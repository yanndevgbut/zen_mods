'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
import { saveModRating, type RatingResult } from '@/app/(store)/rating-actions';
import type { Language } from '@/lib/preferences';
import type { ModRatingSummary } from '@/lib/supabase/mod-ratings';
import styles from './ModRating.module.css';

const scores = [1, 2, 3, 4, 5];

function ratingNumbers(locale: string) {
  return {
    number: new Intl.NumberFormat(locale),
    decimal: new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
  };
}

const formats = { id: ratingNumbers('id-ID'), en: ratingNumbers('en-US') };
const copy = {
  id: {
    empty: 'Belum ada rating', unavailable: 'Rating tidak tersedia', title: 'Rating Mod',
    error: 'Rating belum dapat dimuat.', give: 'Beri rating', saving: 'Menyimpan…', save: 'Simpan rating',
    login: 'Masuk untuk memberi rating', locked: 'Rating tidak bisa diubah.',
    outOf: (score: string) => `${score} dari 5`, own: (score: string) => `Rating Anda: ${score}`,
    count: (count: string) => `${count} penilaian`, stars: (score: number) => `${score} bintang`,
  },
  en: {
    empty: 'No ratings yet', unavailable: 'Rating unavailable', title: 'Mod Rating',
    error: 'Could not load ratings.', give: 'Rate this mod', saving: 'Saving…', save: 'Save rating',
    login: 'Sign in to rate', locked: 'Ratings cannot be changed.',
    outOf: (score: string) => `${score} out of 5`, own: (score: string) => `Your rating: ${score}`,
    count: (count: string, raw: number) => `${count} ${raw === 1 ? 'rating' : 'ratings'}`,
    stars: (score: number) => `${score} ${score === 1 ? 'star' : 'stars'}`,
  },
};

export function RatingStars({ rating, language = 'id' }: { rating?: ModRatingSummary; language?: Language }) {
  const text = copy[language];
  const { number, decimal } = formats[language];
  if (rating?.average == null) return <span className="store-rating"><Star size={12} aria-hidden /> {rating ? text.empty : text.unavailable}</span>;
  const formatted = decimal.format(rating.average);
  return <span className="store-rating" aria-label={`Rating ${text.outOf(formatted)}, ${text.count(number.format(rating.count), rating.count)}`}>
    <Star size={12} fill="currentColor" aria-hidden /> {formatted}
  </span>;
}

export function ModRating({ appId, rating, signedIn, language = 'id' }: { appId: string; rating?: ModRatingSummary; signedIn: boolean; language?: Language }) {
  const text = copy[language];
  const { number, decimal } = formats[language];
  const titleId = useId();
  const [result, submit, pending] = useActionState<RatingResult, FormData>(saveModRating.bind(null, appId), { status: 'idle', message: '' });
  const [choice, setChoice] = useState<number | null>(null);
  const value = choice ?? 0;
  const submittedScore = rating?.own ?? (result.status === 'saved' ? choice : null);
  const ownRating = submittedScore != null ? text.own(text.outOf(number.format(submittedScore))) : undefined;
  return <section className={styles.section} aria-labelledby={titleId}>
    <h3 id={titleId}>{text.title}</h3>
    {!rating ? <p>{text.error}</p> : <>
      <p>{rating.average == null ? text.empty : <strong>{text.outOf(decimal.format(rating.average))}</strong>} · {text.count(number.format(rating.count), rating.count)}</p>
      {submittedScore != null ? <>
        <div className={styles.stars} aria-label={ownRating} role="img">
          {scores.map((score) => <span key={score} className={styles.savedStar} data-filled={score <= submittedScore}><Star size={22} fill={score <= submittedScore ? 'currentColor' : 'none'} aria-hidden /></span>)}
        </div>
        <p role="status">{ownRating}. {text.locked}</p>
      </> : signedIn ? <form action={submit} className={styles.form}>
        <fieldset disabled={pending}>
          <legend>{text.give}</legend>
          <div className={styles.stars}>{scores.map((score) => <label key={score}>
            <input className="sr-only" type="radio" name="score" value={score} checked={score === value} onChange={() => setChoice(score)} required />
            <span className={styles.star} data-filled={score <= value}>
              <Star size={22} fill={score <= value ? 'currentColor' : 'none'} aria-hidden />
              <span className="sr-only">{text.stars(score)}</span>
            </span>
          </label>)}</div>
        </fieldset>
        <button type="submit" className="store-download" disabled={pending || !value}>{pending ? text.saving : text.save}</button>
        {result.message && <p className={styles.message} role={result.status === 'error' ? 'alert' : 'status'}>{result.message}</p>}
      </form> : <Link className={styles.login} href="/login">{text.login}</Link>}
    </>}
  </section>;
}
