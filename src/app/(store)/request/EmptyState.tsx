import { Inbox, Search } from 'lucide-react';
import styles from './request.module.css';

export function EmptyState({ filtered, onCreate, onReset }: { filtered: boolean; onCreate: () => void; onReset: () => void }) {
  const Icon = filtered ? Search : Inbox;
  return <section className={styles.empty}>
    <span className={styles.initial}><Icon size={22} aria-hidden /></span>
    <h2>{filtered ? 'Tidak ada hasil' : 'Belum ada request'}</h2>
    <p>{filtered ? 'Coba nama aplikasi atau status lain.' : 'Ajukan mod dan pantau statusnya di sini.'}</p>
    <button type="button" className={filtered ? styles.secondary : styles.primary} onClick={filtered ? onReset : onCreate}>{filtered ? 'Reset filter' : 'Buat request'}</button>
  </section>;
}
