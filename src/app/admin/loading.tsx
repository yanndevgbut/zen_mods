export default function AdminLoading() {
  return (
    <div role="status">
      <span className="za-sr">Memuat halaman admin…</span>
      <div className="za-panel za-skeleton" aria-hidden="true">
        <div className="za-skeleton-heading" />
        {[0, 1, 2, 3].map((row) => (
          <div className="za-skeleton-row" key={row}><span /><span /><span /></div>
        ))}
      </div>
    </div>
  );
}
