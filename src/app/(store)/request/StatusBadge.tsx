import type { RequestStatus } from '@/lib/supabase/database.types';
import { statusLabels } from './request-data';
import styles from './request.module.css';

export function StatusBadge({ status }: { status: RequestStatus }) {
  return <span className={styles.badge} data-status={status}>{statusLabels[status]}</span>;
}
