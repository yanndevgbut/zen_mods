'use client';

import Link from 'next/link';
import { Star } from 'lucide-react';
import { useActionState, useId, useState } from 'react';
import { saveModRating, type RatingResult } from '@/app/(store)/rating-actions';
import type { ModRatingSummary } from '@/lib/supabase/mod-ratings';
import styles from './ModRating.module.css';

const scores = [1, 2, 3, 4, 5];
const number = new Intl.NumberFormat('id-ID');
const decimal = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function RatingStars({ rating }: { rating?: ModRatingSummary }) {
  if (rating?.average == null) return <span className="store-rating"><Star size={12} aria-hidden /> {rating ? 'Belum ada rating' : 'Rating tidak tersedia'}</span>;
  const formatted = decimal.format(rating.average);
  return <span className="store-rating" aria-label={`Rating ${formatted} dari 5, ${number.format(rating.count)} penilaian`}>
    <Star size={12} fill="currentColor" aria-hidden /> {formatted}
  </span>;
}

export function ModRating({ appId, rating, signedIn }: { appId: string; rating?: ModRatingSummary; signedIn: boolean }) {
  const titleId = useId();
  const [result, submit, pending] = useActionState<RatingResult, FormData>(saveModRating.bind(null, appId), { status: 'idle', message: '' });
  const [choice, setChoice] = useState<number | null>(null);
  const value = choice ?? 0;
  const submittedScore = rating?.own ?? (result.status === 'saved' ? choice : null);
  return <section className={styles.section} aria-labelledby={titleId}>
    <h3 id={titleId}>Rating Mod</h3>
    {!rating ? <p>Rating belum dapat dimuat.</p> : <>
      <p>{rating.average == null ? 'Belum ada rating' : <strong>{decimal.format(rating.average)} dari 5</strong>} · {number.format(rating.count)} penilaian</p>
      {submittedScore != null ? <>
        <div className={styles.stars} aria-label={`Rating Anda: ${submittedScore} dari 5`} role="img">
          {scores.map((score) => <span key={score} className={styles.savedStar} data-filled={score <= submittedScore}><Star size={22} fill={score <= submittedScore ? 'currentColor' : 'none'} aria-hidden /></span>)}
        </div>
        <p role="status">Rating Anda: {submittedScore} dari 5. Rating tidak bisa diubah.</p>
      </> : signedIn ? <form action={submit} className={styles.form}>
        <fieldset disabled={pending}>
          <legend>Beri rating</legend>
          <div className={styles.stars}>{scores.map((score) => <label key={score}>
            <input className="sr-only" type="radio" name="score" value={score} checked={score === value} onChange={() => setChoice(score)} required />
            <span className={styles.star} data-filled={score <= value}>
              <Star size={22} fill={score <= value ? 'currentColor' : 'none'} aria-hidden />
              <span className="sr-only">{score} bintang</span>
            </span>
          </label>)}</div>
        </fieldset>
        <button type="submit" className="store-download" disabled={pending || !value}>{pending ? 'Menyimpan…' : 'Simpan rating'}</button>
        {result.message && <p className={styles.message} role={result.status === 'error' ? 'alert' : 'status'}>{result.message}</p>}
      </form> : <Link className={styles.login} href="/login">Masuk untuk memberi rating</Link>}
    </>}
  </section>;
}
