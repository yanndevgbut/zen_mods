'use client';

import Link from 'next/link';
import { ArrowRight, Box, Clock3, Download, ShieldCheck } from 'lucide-react';
import { health, traffic } from '@/data/admin';
import { useCatalog } from '@/lib/repositories/catalog';
import { CatalogTable } from './catalog-table';
import { useAdminState } from './state';

const maximum = Math.max(...traffic.map((point) => point.downloads));
const total = `${(traffic.reduce((sum, point) => sum + point.downloads, 0) / 1000).toFixed(1)}K`;
const number = new Intl.NumberFormat('id-ID');

export function Overview() {
  const { apps } = useCatalog();
  const { requests, settings } = useAdminState();
  const pending = requests.filter((item) => item.status === 'pending').length;
  const cards = [
    { label: 'Total Mod Aktif', value: apps.filter((app) => app.status === 'Live').length, detail: `${apps.length} build di katalog`, icon: Box, tone: 'blue' },
    { label: 'Unduhan (7 Hari)', value: total, detail: '+18.4%', icon: Download, tone: 'green' },
    { label: 'Request Menunggu', value: pending, detail: pending ? 'Perlu tinjauan' : 'Antrean kosong', icon: Clock3, tone: pending ? 'yellow' : 'green' },
    { label: 'Mirror Uptime', value: '99.98%', detail: settings.maintenance ? 'Mode maintenance' : 'Mirror operasional', icon: ShieldCheck, tone: settings.maintenance ? 'yellow' : 'green' },
  ];
  const newest = [...apps].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 4);

  return (
    <div className="za-overview">
      <section className="za-kpis" aria-label="Ringkasan katalog">
        {cards.map(({ label, value, detail, icon: Icon, tone }) => (
          <div className="za-kpi" key={label}>
            <div className="za-kpi-label"><h2>{label}</h2><Icon size={17} aria-hidden="true" /></div>
            <p className="za-kpi-value za-mono">{value}</p>
            <span className={`za-chip za-${tone}`}>{detail}</span>
          </div>
        ))}
      </section>
      <div className="za-charts">
        <section className="za-panel" aria-labelledby="za-trafik">
          <div className="za-panel-head">
            <div><h2 id="za-trafik">Trafik Unduhan Mingguan</h2><p className="za-sub">Total unduhan APK &amp; OBB per hari</p></div>
            <span className="za-tag za-mono">7 HARI TERAKHIR</span>
          </div>
          <ul className="za-bar-chart" aria-label="Contoh unduhan per hari">
            {traffic.map(({ day, downloads }) => (
              <li className="za-bar-column" key={day} title={`${day}: ${number.format(downloads)} unduhan`}>
                <span className="za-sr">{day}: {number.format(downloads)} unduhan</span>
                <div className="za-bar-track" aria-hidden="true"><span className="za-bar-fill" style={{ height: `${(downloads / maximum) * 100}%` }} /></div>
                <span aria-hidden="true">{day}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="za-panel" aria-labelledby="za-health">
          <div className="za-panel-head"><div><h2 id="za-health">Kesehatan Infrastruktur</h2><p className="za-sub">Status penyimpanan &amp; keamanan ZEN Secure</p></div></div>
          <div className="za-meters">
            {health.map(({ label, value, tone }) => (
              <div key={label} className="za-meter">
                <div><span>{label}</span><span className="za-mono">{value}%</span></div>
                <div className="za-meter-track" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value}><span className={`za-meter-fill za-meter-${tone}`} style={{ width: `${value}%` }} /></div>
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="za-panel" aria-labelledby="za-newest">
        <div className="za-panel-head"><h2 id="za-newest">Katalog Mod Terbaru</h2><Link href="/admin/catalog" className="za-button za-secondary">Lihat Semua <ArrowRight size={15} aria-hidden="true" /></Link></div>
        <CatalogTable items={newest} compact />
      </section>
      <p className="za-demo-note">Trafik unduhan dan kesehatan infrastruktur memakai data contoh.</p>
    </div>
  );
}
