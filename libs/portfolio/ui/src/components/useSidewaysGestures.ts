import { useEffect, type RefObject } from 'react';

/** `WheelEvent.deltaMode` 1 reports lines, not pixels; this is the browsers' usual line height. */
const WHEEL_LINE_PX = 16;
/** A touch has to travel this far before its direction is judged; less is a tap. */
const SWIPE_MIN_PX = 8;
/** Flick speed is averaged over this window, so one jittery sample at lift-off can't reverse it. */
const FLICK_WINDOW_MS = 100;
/** How far ahead a flick is projected (velocity x time) when choosing the card to settle on. */
const FLICK_PROJECTION_MS = 200;
/** Scroll positions can be fractional; anything closer than this counts as the same place. */
const EPSILON_PX = 1;
/** Browsers can report a hair over 1 for an unzoomed page. */
const ZOOMED_SCALE = 1.01;

type Sample = { readonly x: number; readonly time: number };

type Swipe = {
  readonly id: number;
  readonly startX: number;
  readonly startY: number;
  readonly startScroll: number;
  samples: Sample[];
  claimed: boolean;
};

type Options = {
  /** Only the pinned layout needs this; the native row already scrolls sideways by itself. */
  readonly enabled: boolean;
  /** The tall element whose height sets how far the journey scrolls. */
  readonly rootRef: RefObject<HTMLElement | null>;
  /** The sticky, viewport-sized element that receives the gestures. */
  readonly stageRef: RefObject<HTMLElement | null>;
  /** The list whose children are the cards. */
  readonly trackRef: RefObject<HTMLElement | null>;
};

/**
 * Pinned mode has no horizontal scroller, so the browser ignores sideways gestures over it. This
 * translates them into the page scroll that already drives the cards: one source of position, so
 * vertical scrolling, the keyboard and sideways gestures can never disagree.
 *
 * While the reader is pinch-zoomed in, every gesture is left to the browser, because they need it
 * to pan around the enlarged page. `data-zoomed` on the root lifts the CSS `touch-action` too.
 */
export const useSidewaysGestures = ({
  enabled,
  rootRef,
  stageRef,
  trackRef,
}: Options) => {
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!enabled || !root || !stage || !track) return;

    const visual = window.visualViewport;
    const isZoomed = () => (visual?.scale ?? 1) > ZOOMED_SCALE;

    // Page scroll positions at which the first and the last card are centred.
    const range = () => {
      const start = window.scrollY + root.getBoundingClientRect().top;
      return { start, end: start + root.offsetHeight - stage.offsetHeight };
    };

    // Where a sideways move leads: never past the first or last card. Just above or below the
    // journey, moving towards it first brings it into place, so a swipe on a card that is only
    // partly in view still does something; moving away from it does nothing.
    const targetFrom = (from: number, delta: number) => {
      const { start, end } = range();
      return delta > 0
        ? Math.max(from, Math.min(from + delta, end))
        : Math.min(from, Math.max(from + delta, start));
    };

    // `instant` because globals.css makes scrolling smooth, which would lag behind the gesture.
    const jumpTo = (top: number) =>
      window.scrollTo({ top, behavior: 'instant' });

    /* ---- wheel and trackpad ---- */

    // Slow trackpad movement arrives as fractions of a pixel, which a scroll position may drop.
    let carry = 0;

    const onWheel = (event: WheelEvent) => {
      // ctrlKey is how browsers report a trackpad pinch.
      if (event.ctrlKey || isZoomed()) return;
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const unit =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? WHEEL_LINE_PX
          : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
            ? stage.clientWidth
            : 1;
      const delta = event.deltaX * unit;

      // Nowhere left to go this way: leave it to the browser (such as swipe to go back).
      const from = window.scrollY;
      const roomLeft = targetFrom(from, Math.sign(delta) * 2 * EPSILON_PX);
      if (Math.abs(roomLeft - from) < EPSILON_PX) {
        carry = 0;
        return;
      }

      event.preventDefault();
      carry = Math.sign(carry) === -Math.sign(delta) ? delta : carry + delta;
      if (Math.abs(carry) < EPSILON_PX) return;
      const target = targetFrom(from, carry);
      jumpTo(target);
      // The browser may round the position it was given; keep what it dropped for the next event.
      carry = target - window.scrollY;
    };

    /* ---- touch and pen ---- */

    let swipe: Swipe | null = null;

    // Rest on a card, as the native snap row does. `velocity` is in pixels per millisecond.
    const settle = (velocity: number) => {
      const { start, end } = range();
      const from = window.scrollY;
      // Not pinned yet, or already past: the page is between sections, so leave it there.
      if (from < start - EPSILON_PX || from > end + EPSILON_PX) return;
      const projected = from + velocity * FLICK_PROJECTION_MS;
      // The cards' stops are evenly spaced between the first and the last.
      const lastIndex = track.children.length - 1;
      if (lastIndex < 1) return;
      const step = (end - start) / lastIndex;
      const nearest = Math.min(
        lastIndex,
        Math.max(0, Math.round((projected - start) / step)),
      );
      window.scrollTo({ top: start + nearest * step, behavior: 'smooth' });
    };

    // Ends the current swipe. An interrupted one still comes to rest on a card.
    const release = (velocity = 0) => {
      const wasClaimed = swipe?.claimed ?? false;
      swipe = null;
      if (wasClaimed && !isZoomed()) settle(velocity);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') return;
      // A second finger means pinch, not swipe.
      if (!event.isPrimary || isZoomed()) {
        release();
        return;
      }
      swipe = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startScroll: window.scrollY,
        samples: [{ x: event.clientX, time: event.timeStamp }],
        claimed: false,
      };
    };

    const recent = (samples: readonly Sample[], now: number) =>
      samples.filter((sample) => now - sample.time <= FLICK_WINDOW_MS);

    const onPointerMove = (event: PointerEvent) => {
      if (!swipe || event.pointerId !== swipe.id) return;
      const dx = swipe.startX - event.clientX;
      const dy = swipe.startY - event.clientY;
      if (!swipe.claimed) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN_PX) return;
        // Mostly vertical: that is the browser's scroll, not a swipe.
        if (Math.abs(dx) <= Math.abs(dy)) {
          swipe = null;
          return;
        }
        swipe.claimed = true;
      }
      swipe.samples = [
        ...recent(swipe.samples, event.timeStamp),
        { x: event.clientX, time: event.timeStamp },
      ];
      jumpTo(targetFrom(swipe.startScroll, dx));
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!swipe || event.pointerId !== swipe.id) return;
      // A finger that rested before lifting leaves no recent samples, so it has no velocity.
      const samples = recent(swipe.samples, event.timeStamp);
      const first = samples[0];
      const last = samples[samples.length - 1];
      const elapsed = first && last ? last.time - first.time : 0;
      release(elapsed > 0 ? (first.x - last.x) / elapsed : 0);
    };

    const onPointerCancel = (event: PointerEvent) => {
      if (swipe && event.pointerId === swipe.id) release();
    };

    /* ---- pinch zoom ---- */

    const onZoom = () => root.toggleAttribute('data-zoomed', isZoomed());
    onZoom();

    // Not passive: a handled sideways wheel must not also trigger the browser's history swipe.
    stage.addEventListener('wheel', onWheel, { passive: false });
    stage.addEventListener('pointerdown', onPointerDown);
    stage.addEventListener('pointermove', onPointerMove);
    stage.addEventListener('pointerup', onPointerUp);
    stage.addEventListener('pointercancel', onPointerCancel);
    visual?.addEventListener('resize', onZoom);

    return () => {
      stage.removeEventListener('wheel', onWheel);
      stage.removeEventListener('pointerdown', onPointerDown);
      stage.removeEventListener('pointermove', onPointerMove);
      stage.removeEventListener('pointerup', onPointerUp);
      stage.removeEventListener('pointercancel', onPointerCancel);
      visual?.removeEventListener('resize', onZoom);
      root.removeAttribute('data-zoomed');
    };
  }, [enabled, rootRef, stageRef, trackRef]);
};
