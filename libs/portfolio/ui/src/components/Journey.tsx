'use client';

import { useEffect, useRef, useState } from 'react';
import type { Setting, Station } from '../content/content';
import styles from './Journey.module.css';
import { IndiaScene, LondonScene, Stars } from './Scenes';
import { useSidewaysGestures } from './useSidewaysGestures';

type JourneyProps = { readonly stations: readonly Station[] };

/**
 * `pinned`: the section sticks to the viewport; scrolling down or swiping sideways turns a ring of
 * cards, bringing one to the front at a time.
 * `native`: a plain horizontally scrollable row with scroll-snap. This is also the server-render /
 * no-JavaScript state, so the content is always reachable.
 */
type Mode = 'native' | 'pinned';

/** Breathing room kept between the tallest card and the HUD / stage edges. */
const SAFE_GAP_PX = 16;
/** Extra room required to ENTER pinned mode, so a viewport hovering at the threshold can't flap. */
const ENTER_SLACK_PX = 24;

/** How quickly the ring catches up with the scroll position. Longer glides more, shorter is tighter. */
const GLIDE_MS = 90;
/** Assumed length of the first frame after a rest, when there is no previous one to measure from. */
const FRAME_MS = 16;
/** The ring never trails the scroll by more than this many cards, so a long jump doesn't spin it. */
const MAX_LAG = 1.5;

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

/**
 * Turns an even scroll position (in cards) into the ring's position. It slows as each card comes to
 * the front and speeds up between cards, with no corner in the motion and no stretch where scrolling
 * does nothing.
 */
const ringPosition = (position: number) =>
  position - Math.sin(2 * Math.PI * position) / (2 * Math.PI);

/**
 * How many cards round the ring a hidden card waits. It must be past the point where cards vanish
 * and short of a full circle, or a far card would come back round, unseen, in front of this one.
 */
const RING_LIMIT = 3;

/** Cards fade as they turn away and are gone by the time they would show their back. */
const ringOpacity = (distance: number) =>
  distance <= 1 ? 1 - 0.15 * distance : clamp(0.85 * (2 - distance));

let linkFollowed = false;

/**
 * Pinning makes the page much taller just after it opens, so a link to a section below the journey
 * (such as `/#lab`) would stop short. Go there again. Only once, and only for the address the
 * document was opened with: a reload, Back, Forward and moves within the app keep their own scroll.
 */
const followOpeningLink = (journey: HTMLElement) => {
  if (linkFollowed) return;
  linkFollowed = true;
  const [opened] = performance.getEntriesByType(
    'navigation',
  ) as PerformanceNavigationTiming[];
  if (opened?.type !== 'navigate') return;
  if (new URL(opened.name).pathname !== window.location.pathname) return;
  const target = document.getElementById(window.location.hash.slice(1));
  if (!target) return;
  const isBelow =
    journey.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
  if (!isBelow) return;
  const goThere = () => target.scrollIntoView({ behavior: 'instant' });
  goThere();
  // The browser's own smooth scroll to the link still has one step to apply; land after it.
  requestAnimationFrame(goThere);
};

/**
 * The career as a journey you travel sideways. The backdrop follows the station nearest the
 * centre of the screen, so it changes between India and London as the story moves.
 *
 * Pinned mode is only used when it is safe: motion is allowed and the tallest card fits the real
 * stage height (measured, not assumed). Otherwise the same markup is a swipeable, snap-scrolling
 * row. Mode never flips while the user is inside or past the section, because that would change
 * the page height under their scroll position.
 */
export const Journey = ({ stations }: JourneyProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLOListElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const indiaRef = useRef<HTMLDivElement>(null);
  const londonRef = useRef<HTMLDivElement>(null);
  const nightRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const probeRef = useRef<HTMLSpanElement>(null);
  const modeRef = useRef<Mode>('native');
  const pendingRef = useRef(false);
  const openedPinnedRef = useRef(false);
  const [mode, setMode] = useState<Mode>('native');
  const [active, setActive] = useState(0);

  // Decide the mode. Re-evaluated on resize, when a card changes size (such as
  // a late font) and when the motion preference changes.
  useEffect(() => {
    const root = rootRef.current;
    const track = trackRef.current;
    const hud = hudRef.current;
    const probe = probeRef.current;
    if (!root || !track || !hud || !probe) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const apply = (next: Mode) => {
      modeRef.current = next;
      setMode(next);
    };

    const decide = (force = false) => {
      if (reduceMotion.matches) {
        apply('native');
        return;
      }

      // The stage is `100svh`, so measure that same unit rather than `innerHeight`, which on
      // mobile is the larger height once the URL bar collapses.
      const stageHeight = probe.offsetHeight || window.innerHeight;
      // Natural card height. In pinned mode a card is capped (max-height, scrolls inside itself),
      // so its offsetHeight would hide an overflow and the fit check could never fail.
      const naturalHeight = (item: HTMLElement) => {
        const card = (item.firstElementChild as HTMLElement | null) ?? item;
        return card.scrollHeight + (card.offsetHeight - card.clientHeight);
      };
      const tallest = Math.max(
        ...Array.from(track.children, (child) =>
          naturalHeight(child as HTMLElement),
        ),
      );
      // The card is vertically centred, so the HUD at the bottom costs its height twice.
      const hudBlock =
        hud.offsetHeight +
        (parseFloat(getComputedStyle(hud).bottom) || 0) +
        SAFE_GAP_PX;
      const room = stageHeight - 2 * hudBlock - tallest;
      const wantPinned =
        modeRef.current === 'pinned' ? room >= 0 : room >= ENTER_SLACK_PX;
      const next: Mode = wantPinned ? 'pinned' : 'native';
      if (next === modeRef.current) {
        pendingRef.current = false;
        return;
      }

      // Flipping changes the section's height. Only do it while the section is still below the
      // viewport (not reached), unless the user changed their motion preference (forced). A flip
      // that has to wait is retried from the scroll handler as soon as the section is below again.
      const rect = root.getBoundingClientRect();
      if (force || rect.top > window.innerHeight) {
        pendingRef.current = false;
        apply(next);
      } else {
        pendingRef.current = true;
      }
    };

    const onResize = () => decide();
    const onScroll = () => {
      if (pendingRef.current) decide();
    };
    const onMotionChange = () => decide(true);

    decide(true);
    openedPinnedRef.current = modeRef.current === 'pinned';
    const resizeObserver = new ResizeObserver(onResize);
    // The cards, not the track: on the ring the track is always the size of the stage.
    Array.from(track.children, (item) => resizeObserver.observe(item));
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    reduceMotion.addEventListener('change', onMotionChange);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      reduceMotion.removeEventListener('change', onMotionChange);
    };
  }, []);

  // Drive position, progress and the active station from whichever scroller the mode uses.
  useEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!root || !stage || !viewport || !track) return;

    const items = Array.from(track.children) as HTMLElement[];
    const isPinned = mode === 'pinned';
    let travel = 0;
    // Where the reader was at the last update: how far along, and how far below the journey's end.
    let place = { entered: false, progress: 0, beyond: 0 };

    const nearestTo = (centerX: number) => {
      let best = 0;
      let bestDistance = Infinity;
      items.forEach((item, index) => {
        const rect = item.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - centerX);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      return best;
    };

    // Pinned: scrolling (or swiping) one card's width turns the ring by one card. Re-measured
    // whenever the geometry can change (resize, card size change), never per frame.
    const measure = () => {
      travel = Math.max(0, items.length - 1) * (items[0]?.offsetWidth ?? 0);
      if (isPinned) root.style.height = `${travel + stage.offsetHeight}px`;
    };

    const india = indiaRef.current;
    const london = londonRef.current;
    const night = nightRef.current;
    const fill = fillRef.current;

    // Each value is written on the one element that uses it, and is registered as non-inheriting in
    // the CSS, so a frame restyles these few elements and not every node in the section.
    const setAll = (
      element: HTMLElement | null,
      values: Record<string, number>,
    ) =>
      Object.entries(values).forEach(([name, value]) =>
        element?.style.setProperty(name, value.toFixed(4)),
      );

    // Turns the ring, and the scenery with it.
    const turnTo = (position: number) => {
      items.forEach((item, index) => {
        const offset = clamp(index - position, -RING_LIMIT, RING_LIMIT);
        setAll(item, {
          '--ring-turn': offset,
          '--ring-show': ringOpacity(Math.abs(offset)),
        });
      });

      const settingAt = (index: number) => stations[index]?.setting;
      const from = clamp(Math.floor(position), 0, items.length - 1);
      const here = settingAt(from);
      const next = settingAt(Math.min(from + 1, items.length - 1));
      const part = here === next ? 0 : position - from;
      // Like the cards, the place being left goes one way and the next arrives from the other,
      // whichever of the two it is.
      const shareOf = (place: Setting) => (place === here ? 1 - part : part);
      const turnWorld = (element: HTMLElement | null, place: Setting) =>
        setAll(element, {
          '--ring-turn': place === here ? -part : 1 - part,
          '--ring-show': clamp((shareOf(place) - 0.15) * 2),
        });
      turnWorld(india, 'india');
      turnWorld(london, 'london');
      setAll(night, { '--ring-show': shareOf('london') });
      setActive(clamp(Math.round(position), 0, items.length - 1));
    };

    let frame = 0;
    let shown: number | null = null;
    let lastTime: number | null = null; // null while at rest
    // Follows the scroll position smoothly: a mouse wheel moves the page in steps, and the ring
    // should not. Keeps asking for frames until it has caught up, then stops.
    const glideTo = (target: number, now: number) => {
      const elapsed =
        lastTime === null ? FRAME_MS : clamp(now - lastTime, 0, 50);
      if (shown === null) shown = target;
      shown = clamp(shown, target - MAX_LAG, target + MAX_LAG);
      shown += (target - shown) * (1 - Math.exp(-elapsed / GLIDE_MS));
      if (Math.abs(target - shown) < 0.0005) shown = target;
      turnTo(ringPosition(shown));
      lastTime = shown === target ? null : now;
      if (shown !== target) schedule();
    };

    const update = (now: number) => {
      frame = 0;
      let progress: number;

      if (isPinned) {
        const rect = root.getBoundingClientRect();
        const span = rect.height - stage.offsetHeight;
        progress = span > 0 ? clamp(-rect.top / span) : 0;
        place = {
          entered: rect.top < 0,
          progress,
          beyond: Math.max(0, -rect.top - span),
        };
        setAll(fill, { '--progress': progress });
        glideTo(progress * (items.length - 1), now);
      } else {
        const max = viewport.scrollWidth - viewport.clientWidth;
        progress = max > 0 ? clamp(viewport.scrollLeft / max) : 0;
        const rect = viewport.getBoundingClientRect();
        setActive(nearestTo(rect.left + rect.width / 2));
        root.style.setProperty('--progress', progress.toFixed(4));
      }
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    // A change in card width changes the section's height, so the same scroll position would now
    // show a different card. Put the reader back where they were.
    const keepPlace = () => {
      const start = window.scrollY + root.getBoundingClientRect().top;
      const top = start + place.progress * travel + place.beyond;
      window.scrollTo({ top, behavior: 'instant' });
    };
    const onGeometryChange = () => {
      const before = travel;
      measure();
      if (isPinned && place.entered && travel !== before) keepPlace();
      schedule();
    };

    measure();
    if (isPinned && openedPinnedRef.current) {
      openedPinnedRef.current = false;
      followOpeningLink(root);
    }
    update(performance.now());

    const scroller: HTMLElement | Window = isPinned ? window : viewport;
    scroller.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onGeometryChange);
    const geometryObserver = new ResizeObserver(onGeometryChange);
    items.forEach((item) => geometryObserver.observe(item));
    geometryObserver.observe(stage);

    return () => {
      scroller.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onGeometryChange);
      geometryObserver.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      root.style.removeProperty('height');
      root.style.removeProperty('--progress');
      [...items, india, london, night, fill].forEach((element) =>
        ['--ring-turn', '--ring-show', '--progress'].forEach((name) =>
          element?.style.removeProperty(name),
        ),
      );
    };
  }, [mode, stations]);

  useSidewaysGestures({
    enabled: mode === 'pinned',
    rootRef,
    stageRef,
    trackRef,
  });

  if (stations.length === 0) return null;

  const current = stations[active] ?? stations[0];
  const pinned = mode === 'pinned';
  const lastIndex = Math.max(1, stations.length - 1);

  return (
    <div
      className={styles.journey}
      ref={rootRef}
      data-mode={mode}
      data-setting={current.setting}
    >
      <span className={styles.probe} ref={probeRef} aria-hidden="true" />
      <div className={styles.stage} ref={stageRef}>
        <div className={styles.backdrop} aria-hidden="true">
          <span className={`${styles.layer} ${styles.india}`} />
          <span className={`${styles.layer} ${styles.london}`} ref={nightRef} />
          <div
            className={`${styles.world} ${styles.worldIndia}`}
            ref={indiaRef}
          >
            <span className={`${styles.orb} ${styles.sun}`} />
            <IndiaScene className={`${styles.scene} ${styles.sceneIndia}`} />
            <span className={`${styles.watermark} ${styles.wmIndia}`}>
              India
            </span>
          </div>
          <div
            className={`${styles.world} ${styles.worldLondon}`}
            ref={londonRef}
          >
            <Stars className={styles.stars} />
            <span className={`${styles.orb} ${styles.moon}`} />
            <LondonScene className={`${styles.scene} ${styles.sceneLondon}`} />
            <span className={`${styles.watermark} ${styles.wmLondon}`}>
              London
            </span>
          </div>
        </div>

        <div
          className={styles.viewport}
          ref={viewportRef}
          {...(pinned
            ? {}
            : {
                role: 'region',
                'aria-label': 'Scrollable career timeline',
                tabIndex: 0,
              })}
        >
          <ol
            className={styles.track}
            ref={trackRef}
            aria-label="Career timeline"
          >
            {stations.map((station) => (
              <li
                key={station.id}
                className={`${styles.station} ${styles[`c_${station.color}`]}`}
              >
                <article className={styles.card}>
                  <div className={styles.head}>
                    <p className={styles.year}>{station.year}</p>
                    <p className={styles.scope}>{station.scope}</p>
                  </div>
                  <p className={styles.place}>{station.place}</p>
                  <h3 className={styles.stationTitle}>{station.title}</h3>
                  <p className={styles.body}>{station.summary}</p>
                  {station.metrics && (
                    <ul className={styles.metrics}>
                      {station.metrics.map((metric) => (
                        <li key={metric.label}>
                          <strong>{metric.value}</strong>
                          <span>{metric.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {station.note && (
                    <p className={styles.footnote}>{station.note}</p>
                  )}
                </article>
              </li>
            ))}
          </ol>
        </div>

        <div className={styles.hud} ref={hudRef} aria-hidden="true">
          <p className={styles.where}>
            <span>{current.where}</span>
            <span>
              {active + 1} / {stations.length}
            </span>
          </p>
          <div className={styles.meter}>
            <span className={styles.meterFill} ref={fillRef} />
            {stations.map((station, index) => (
              <span
                key={station.id}
                className={`${styles.tick} ${styles[`c_${station.color}`]}`}
                data-active={index === active ? 'true' : undefined}
                style={{ left: `${(index / lastIndex) * 100}%` }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
