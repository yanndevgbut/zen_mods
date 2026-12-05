import styles from './CatalogLoading.module.css';

export function CatalogLoadingScreen({ detail = false }: { detail?: boolean }) {
  return <main id="main-content" className={styles.screen}>
    <div className={styles.status} role="status">
      <span className={styles.scene} aria-hidden="true">
        <span className={styles.cube}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</span>
      </span>
      <span className={styles.indonesian}>{detail ? 'Memuat detail aplikasi…' : 'Memuat katalog dan memeriksa paket…'}</span>
      <span className={styles.english}>{detail ? 'Loading app details…' : 'Loading the catalog and checking your plan…'}</span>
    </div>
  </main>;
}

export default function CatalogLoading() {
  return <CatalogLoadingScreen />;
}
