'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { StoreCopy } from './store-copy';

const rotationDelay = 5000;
const settleDelay = 160;
const cloneCount = 3;

function snapPoints(track: HTMLDivElement) {
  const origin = (track.firstElementChild as HTMLElement | null)?.offsetLeft ?? 0;
  return Array.from(track.children, (child) => (child as HTMLElement).offsetLeft - origin);
}

function closestPoint(points: number[], left: number) {
  return points.reduce((best, point, index) => Math.abs(point - left) < Math.abs(points[best] - left) ? index : best, 0);
}

export function FeaturedRail({ cards, autoplay, blocked, text }: { cards: ReactNode[]; autoplay: boolean; blocked: boolean; text: StoreCopy }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [paused, setPaused] = useState(false);
  const [bounds, setBounds] = useState({ start: true, end: true });
  const loop = autoplay && !reducedMotion && cards.length > 1;
  const title = text.featured;

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(preference.matches);
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let settle: number | undefined;
    const refresh = () => setBounds({ start: track.scrollLeft < 2, end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 2 });
    const onScroll = () => {
      refresh();
      window.clearTimeout(settle);
      if (!loop) return;
      settle = window.setTimeout(() => {
        const points = snapPoints(track);
        if (track.scrollLeft < points[cards.length] - 2) return;
        const index = closestPoint(points, track.scrollLeft);
        track.scrollTo({ left: points[index % cards.length], behavior: 'instant' });
      }, settleDelay);
    };
    const observer = new ResizeObserver(refresh);
    observer.observe(track);
    for (const card of track.children) observer.observe(card);
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      track.removeEventListener('scroll', onScroll);
      window.clearTimeout(settle);
    };
  }, [cards.length, loop]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || !loop || paused || blocked) return;
    let timer: number | undefined;
    let pointerDown = false;
    let visible = false;
    const schedule = () => {
      window.clearTimeout(timer);
      if (!visible || document.hidden || pointerDown) return;
      timer = window.setTimeout(() => {
        if (track.matches(':focus-within') || (window.matchMedia('(hover: hover)').matches && track.matches(':hover'))) return;
        const points = snapPoints(track);
        const index = closestPoint(points, track.scrollLeft);
        if (index < cards.length) track.scrollTo({ left: points[index + 1], behavior: 'smooth' });
        schedule();
      }, rotationDelay);
    };
    const startPointer = () => { pointerDown = true; schedule(); };
    const endPointer = () => { pointerDown = false; schedule(); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); });
    const events = ['pointerenter', 'pointerleave', 'focusin', 'focusout', 'scroll'];
    observer.observe(track);
    for (const event of events) track.addEventListener(event, schedule, { passive: true });
    track.addEventListener('pointerdown', startPointer);
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
    document.addEventListener('visibilitychange', schedule);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      for (const event of events) track.removeEventListener(event, schedule);
      track.removeEventListener('pointerdown', startPointer);
      window.removeEventListener('pointerup', endPointer);
      window.removeEventListener('pointercancel', endPointer);
      document.removeEventListener('visibilitychange', schedule);
    };
  }, [blocked, cards.length, loop, paused]);

  const shift = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    const points = snapPoints(track);
    const index = closestPoint(points, track.scrollLeft);
    const next = Math.min(points.length - 1, Math.max(0, index + direction));
    track.scrollTo({ left: points[next], behavior: reducedMotion ? 'instant' : 'smooth' });
  };

  return <section className="store-section store-section-hero" aria-label={title} data-enter="">
    <div className="store-section-head">
      <h2>{title}</h2>
      <div className="store-rail-actions">
        {loop && <button type="button" className="store-rotation-button" onClick={() => setPaused(!paused)}>{paused ? text.resumeFeatured : text.pauseFeatured}</button>}
        <button type="button" className="store-icon-button" aria-label={text.scrollLeft(title)} disabled={bounds.start} onClick={() => shift(-1)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className="store-icon-button" aria-label={text.scrollRight(title)} disabled={bounds.end} onClick={() => shift(1)}><ChevronRight size={18} aria-hidden /></button>
      </div>
    </div>
    <div ref={trackRef} className="store-rail store-rail-hero store-featured-track no-scrollbar">
      {cards}
      {loop && Array.from({ length: cloneCount }, (_, index) => <div key={`clone-${index}`} inert aria-hidden="true">{cards[index % cards.length]}</div>)}
    </div>
  </section>;
}
