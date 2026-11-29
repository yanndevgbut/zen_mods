export type RequestStatus = 'pending' | 'approved' | 'rejected';
export type AdminRequest = {
  id: string;
  app: string;
  user: string;
  note: string;
  status: RequestStatus;
};

export const initialRequests: AdminRequest[] = [
  { id: '101', app: 'Alight Motion v5.0.270', user: 'raka.p@example.com', note: 'Request patch export XML tanpa lag di Android 14', status: 'pending' },
  { id: '102', app: 'Spotify Hi-Fi Rev', user: 'dimas.arya@example.com', note: 'Update versi terbaru, versi lama lirik tidak muncul', status: 'pending' },
  { id: '103', app: 'Stardew Valley v1.6', user: 'naufal.dev@example.com', note: 'Dukungan SMAPI loader terbaru', status: 'pending' },
];

export const editableRoles = ['Member', 'Premium', 'Moderator'] as const;
export type EditableRole = (typeof editableRoles)[number];
export type AdminUser = { id: string; name: string; email: string; role: EditableRole | 'Super Admin'; points: number };

export const initialUsers: AdminUser[] = [
  { id: 'yann', name: 'Yann waras', email: 'yann@example.com', role: 'Super Admin', points: 9990 },
  { id: 'raka', name: 'Raka Pratama', email: 'raka.p@example.com', role: 'Premium', points: 1420 },
  { id: 'dimas', name: 'Dimas Arya', email: 'dimas.arya@example.com', role: 'Member', points: 310 },
];

export const initialSettings = { autoScan: true, publicRequests: true, maintenance: false };
export type AdminSettings = typeof initialSettings;
export const settingRows: { key: keyof AdminSettings; label: string; detail: string }[] = [
  { key: 'autoScan', label: 'Auto-Scan SHA-256 (ZEN Secure)', detail: 'Verifikasi file APK sebelum dipublikasikan.' },
  { key: 'publicRequests', label: 'Izinkan Request Mod Publik', detail: 'Izinkan permintaan update versi atau aplikasi baru.' },
  { key: 'maintenance', label: 'Mode Maintenance', detail: 'Tutup sementara akses publik ke katalog ZEN MODS.' },
];

export const traffic = [
  { day: 'Sen', downloads: 9600 }, { day: 'Sel', downloads: 12100 },
  { day: 'Rab', downloads: 8400 }, { day: 'Kam', downloads: 14100 },
  { day: 'Jum', downloads: 13000 }, { day: 'Sab', downloads: 15500 },
  { day: 'Min', downloads: 11500 },
];

export const health = [
  { label: 'Kapasitas Mirror CDN', value: 68, tone: 'blue' },
  { label: 'Build Lolos Scan SHA-256', value: 100, tone: 'green' },
  { label: 'Bandwidth Bulanan', value: 42, tone: 'yellow' },
];

export const demoDownloads: Record<string, string> = {
  hypemotion: '24.8K',
  'wink-ai': '19.1K',
  'apex-drift': '31.4K',
  'gg-mouse': '12.5K',
  'pulse-music': '16.9K',
  'chronos-rpg': '8.2K',
};
