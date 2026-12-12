import { requestFilters, statusLabels, type RequestFilter } from './request-data';
import styles from './request.module.css';

export function StatusFilterPills({ active, counts, onChange }: { active: RequestFilter; counts: Record<RequestFilter, number>; onChange: (filter: RequestFilter) => void }) {
  return <div className={styles.filters} role="group" aria-label="Filter status request">
    {requestFilters.map((filter) => <button key={filter} type="button" className={styles.pill} aria-pressed={active === filter} onClick={() => onChange(filter)}>{statusLabels[filter]} <span>{counts[filter]}</span></button>)}
  </div>;
}
