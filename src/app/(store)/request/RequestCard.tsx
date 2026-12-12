import { Copy } from 'lucide-react';
import { normalizeRequestLink } from '@/lib/request-link';
import { requestDate, type RequestRow } from './request-data';
import { StatusBadge } from './StatusBadge';
import styles from './request.module.css';

export function RequestCard({ request, onOpen, onCopy }: { request: RequestRow; onOpen?: () => void; onCopy: (url: string) => void }) {
  const url = request.app_url && normalizeRequestLink(request.app_url);
  const title = <bdi>{request.app_name}</bdi>;
  return <article className={styles.card}>
    <header className={styles.cardHeader}>
      <span className={styles.initial} aria-hidden>{Array.from(request.app_name.trim())[0]?.toLocaleUpperCase('id-ID') || 'R'}</span>
      <h2>{onOpen ? <button className={styles.cardOpen} type="button" onClick={onOpen}>{title}</button> : title}</h2>
      <StatusBadge status={request.status} />
    </header>
    <dl className={styles.info}>
      <div><dt>Link</dt><dd className={styles.linkRow}>{url ? <><bdi>{new URL(url).hostname}</bdi><button className={styles.iconButton} type="button" aria-label="Salin link aplikasi" onClick={() => onCopy(url)}><Copy size={16} aria-hidden /></button></> : 'Tidak tersedia'}</dd></div>
      <div><dt>Bagian dimodifikasi</dt><dd className={styles.chips}>{request.mod_details?.split('\n').filter(Boolean).map((detail, i) => <span key={i}>{detail}</span>) || 'Tidak dicantumkan'}</dd></div>
      <div><dt>Deskripsi</dt><dd><p className={onOpen ? styles.preview : styles.description}>{request.note}</p>{onOpen && <button type="button" className={styles.more} onClick={onOpen}>Selengkapnya</button>}</dd></div>
    </dl>
    <footer className={styles.date}>Dikirim <time dateTime={request.created_at}>{requestDate(request.created_at)}</time></footer>
  </article>;
}
