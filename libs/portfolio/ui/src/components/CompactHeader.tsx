'use client';

import Image, { type StaticImageData } from 'next/image';
import { useEffect, useRef, useState } from 'react';
import styles from './CompactHeader.module.css';

export type CompactNavItem = { readonly label: string; readonly href: string };

type CompactHeaderProps = {
  readonly name: string;
  readonly role: string;
  readonly avatar: StaticImageData;
  readonly items: readonly CompactNavItem[];
};

/**
 * The hero collapses into this slim bar once it has scrolled out of view. It lives inside the
 * hero's <header>, so the page keeps a single banner landmark, and it is observed against that
 * parent: no scroll listener, no layout reads. Hidden it is `visibility: hidden`, so its links
 * are neither focusable nor announced; with no JavaScript it simply never appears.
 */
export const CompactHeader = ({
  name,
  role,
  avatar,
  items,
}: CompactHeaderProps) => {
  const barRef = useRef<HTMLDivElement>(null);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const hero = barRef.current?.parentElement;
    if (!hero) return;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]; // newest wins if several are queued
      // Collapsed only once the hero has gone off the TOP (not while it is still below us).
      setCollapsed(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.bar} data-collapsed={collapsed} ref={barRef}>
      <a className={styles.brand} href="#top">
        {/* Decorative here: the name is right beside it. */}
        <Image
          className={styles.avatar}
          src={avatar}
          alt=""
          width={34}
          height={34}
          loading="eager"
        />
        <span className={styles.who}>
          <strong>{name}</strong>
          <span className={styles.role}>{role}</span>
        </span>
      </a>
      <nav className={styles.nav} aria-label="Sections">
        {items.map((item) => (
          <a key={item.href} href={item.href}>
            {item.label}
          </a>
        ))}
      </nav>
    </div>
  );
};
