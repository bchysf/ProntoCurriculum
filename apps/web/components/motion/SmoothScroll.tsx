'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';
import { frame, cancelFrame } from 'motion/react';

/** Inertial page scroll, driven by motion's frame loop so scroll-linked
 *  animations read the same scroll value Lenis just wrote. Disabled when the
 *  user prefers reduced motion. */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 1, autoRaf: false });
    const update = (data: { timestamp: number }) => lenis.raf(data.timestamp);
    frame.update(update, true);
    return () => {
      cancelFrame(update);
      lenis.destroy();
    };
  }, []);
  return null;
}
