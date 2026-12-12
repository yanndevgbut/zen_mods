import Link from 'next/link';
import { ArrowLeft, House, List, Plus } from 'lucide-react';
import styles from './request.module.css';

export function RequestHeader({ onCreate }: { onCreate?: () => void }) {
  return <header className={styles.header}>
    <Link href="/" className={styles.iconButton} aria-label="Kembali ke katalog"><ArrowLeft size={20} aria-hidden /></Link>
    <h1>Request Mod</h1>
    {onCreate && <button type="button" className={styles.primary} onClick={onCreate}><Plus size={16} aria-hidden /> Request</button>}
  </header>;
}

export function RequestNav() {
  return <nav className={styles.nav} aria-label="Navigasi bawah">
    <Link href="/"><House size={19} aria-hidden /> Beranda</Link>
    <Link href="/request" aria-current="page"><List size={19} aria-hidden /> Request Mod</Link>
  </nav>;
}
