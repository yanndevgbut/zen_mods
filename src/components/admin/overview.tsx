import Link from 'next/link';
import { ArrowRight, Box, Clock3, Download, Layers } from 'lucide-react';
import type { AdminOverview } from '@/data/admin';
import { CatalogTable } from './catalog-table';

const number = new Intl.NumberFormat('id-ID');

export function Overview({ data }: { data: AdminOverview }) {
  const { latest, totalApps, liveApps, pendingRequests, latestUnavailable } = data;
  const cards = [
    { label: 'Total Mod Aktif', value: liveApps, detail: 'Dipublikasikan', icon: Box, tone: 'green' },
    { label: 'Build di Katalog', value: totalApps, detail: 'Semua status', icon: Layers, tone: 'blue' },
    { label: 'Request Menunggu', value: pendingRequests, detail: pendingRequests ? 'Perlu tinjauan' : 'Antrean kosong', icon: Clock3, tone: pendingRequests ? 'yellow' : 'green' },
    { label: 'Unduhan (7 Hari)', value: null, detail: 'Data tidak tersedia', icon: Download, tone: 'yellow' },
  ];

  return (
    <div className="za-overview">
      <section className="za-kpis" aria-label="Ringkasan katalog">
        {cards.map(({ label, value, detail, icon: Icon, tone }) => (
          <div className="za-kpi" key={label}>
            <div className="za-kpi-label"><h2>{label}</h2><Icon size={17} aria-hidden="true" /></div>
            <p className="za-kpi-value za-mono">{value === null ? '—' : number.format(value)}</p>
            <span className={`za-chip za-${value === null ? 'yellow' : tone}`}>{value === null ? 'Data tidak tersedia' : detail}</span>
          </div>
        ))}
      </section>
      <section className="za-panel" aria-labelledby="za-newest">
        <div className="za-panel-head"><h2 id="za-newest">Katalog Mod Terbaru</h2><Link href="/admin/catalog" className="za-button za-secondary">Lihat Semua <ArrowRight size={15} aria-hidden="true" /></Link></div>
        {latestUnavailable ? <p className="za-form-error" role="alert">Gagal memuat mod terbaru.</p> : <CatalogTable items={latest} compact />}
      </section>
      <p className="za-sub">Trafik unduhan dan kesehatan infrastruktur belum terhubung ke sumber data.</p>
    </div>
  );
}
