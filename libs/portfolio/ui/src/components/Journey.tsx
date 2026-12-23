'use client';

import { useEffect, useRef, useState } from 'react';
import type { Station } from '../content/content';
import styles from './Journey.module.css';
import { IndiaScene, LondonScene, Stars } from './Scenes';
import { useSidewaysGestures } from './useSidewaysGestures';

type JourneyProps = { readonly stations: readonly Station[] };

/**
 * `pinned`: the section sticks to the viewport; scrolling down or swiping sideways moves the cards.
 * `native`: a plain horizontally scrollable row with scroll-snap. This is also the server-render /
 * no-JavaScript state, so the content is always reachable.
 */
type Mode = 'native' | 'pinned';

/** Breathing room kept between the tallest card and the HUD / stage edges. */
const SAFE_GAP_PX = 16;
/** Extra room required to ENTER pinned mode, so a viewport hovering at the threshold can't flap. */
const ENTER_SLACK_PX = 24;

const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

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
  const probeRef = useRef<HTMLSpanElement>(null);
  const modeRef = useRef<Mode>('native');
  const pendingRef = useRef(false);
  const [mode, setMode] = useState<Mode>('native');
  const [active, setActive] = useState(0);

  // Decide the mode. Re-evaluated on resize, font load (track size change) and motion preference.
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
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(track);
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

    // Pinned: one pixel of vertical scroll is one pixel of sideways travel. Re-measured whenever
    // the geometry can change (resize, track size change), never per frame.
    const measure = () => {
      travel = Math.max(0, track.scrollWidth - viewport.clientWidth);
      if (isPinned) root.style.height = `${travel + stage.offsetHeight}px`;
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      let progress: number;
      let centerX: number;

      if (isPinned) {
        const rect = root.getBoundingClientRect();
        const span = rect.height - stage.offsetHeight;
        progress = span > 0 ? clamp(-rect.top / span) : 0;
        place = {
          entered: rect.top < 0,
          progress,
          beyond: Math.max(0, -rect.top - span),
        };
        root.style.setProperty('--x', `${-progress * travel}px`);
        // clientWidth excludes a classic scrollbar, unlike innerWidth.
        centerX = document.documentElement.clientWidth / 2;
      } else {
        const max = viewport.scrollWidth - viewport.clientWidth;
        progress = max > 0 ? clamp(viewport.scrollLeft / max) : 0;
        const rect = viewport.getBoundingClientRect();
        centerX = rect.left + rect.width / 2;
      }

      root.style.setProperty('--progress', progress.toFixed(4));
      setActive(nearestTo(centerX));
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
    update();

    const scroller: HTMLElement | Window = isPinned ? window : viewport;
    scroller.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onGeometryChange);
    const geometryObserver = new ResizeObserver(onGeometryChange);
    geometryObserver.observe(track);
    geometryObserver.observe(stage);

    return () => {
      scroller.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', onGeometryChange);
      geometryObserver.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      root.style.removeProperty('height');
      root.style.removeProperty('--x');
    };
  }, [mode]);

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
          <span className={`${styles.layer} ${styles.london}`} />
          <Stars className={`${styles.layer} ${styles.stars}`} />
          <span className={styles.orb} />
          <IndiaScene className={`${styles.scene} ${styles.sceneIndia}`} />
          <LondonScene className={`${styles.scene} ${styles.sceneLondon}`} />
          <span
            className={`${styles.layer} ${styles.watermark} ${styles.wmIndia}`}
          >
            India
          </span>
          <span
            className={`${styles.layer} ${styles.watermark} ${styles.wmLondon}`}
          >
            London
          </span>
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
            <span className={styles.meterFill} />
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
