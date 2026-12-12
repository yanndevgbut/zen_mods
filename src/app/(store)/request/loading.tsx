import { RequestSkeleton } from './RequestBoard';
import { RequestHeader, RequestNav } from './RequestHeader';
import styles from './request.module.css';

export default function RequestLoading() {
  return <main id="main-content" tabIndex={-1} className={styles.page} lang="id">
    <RequestHeader />
    <RequestSkeleton />
    <RequestNav />
  </main>;
}
