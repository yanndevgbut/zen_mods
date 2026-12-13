'use client';

import Image from 'next/image';
import { useState } from 'react';
import { catalogAssetMaxLength, isCatalogIconUrl, trustedCatalogAsset } from '@/lib/catalog-assets';

export function CatalogIconField({ current = '', optional = false }: { current?: string; optional?: boolean }) {
  const [value, setValue] = useState(optional ? '' : current);
  const [failed, setFailed] = useState('');
  const src = trustedCatalogAsset(value.trim() || current);
  return <label className={`za-field${optional ? ' za-full' : ''}`}>
    URL ikon{optional ? ' (opsional)' : ''}
    <input name="icon" className="za-input" maxLength={catalogAssetMaxLength} value={value} placeholder="https://play-lh.googleusercontent.com/…" autoComplete="off" spellCheck={false} onChange={(event) => {
      const input = event.currentTarget;
      const url = input.value.trim();
      input.setCustomValidity(!url || isCatalogIconUrl(url) ? '' : 'Masukkan URL gambar langsung atau path lokal, bukan URL halaman Play Store.');
      setValue(input.value);
    }} />
    <span className="za-sub">{optional ? 'Kosongkan untuk mempertahankan ikon saat ini. ' : ''}Salin URL gambar ikon langsung dari Play Store, bukan URL halaman aplikasinya.</span>
    {src && src !== failed && <Image src={src} alt="Pratinjau ikon" width={42} height={42} unoptimized referrerPolicy="no-referrer" onError={() => setFailed(src)} />}
    {src && src === failed && <span className="za-sub">Pratinjau ikon tidak dapat dimuat.</span>}
  </label>;
}
