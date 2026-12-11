import type { Language } from '@/lib/preferences';

const id = {
  home: 'Beranda', apps: 'Aplikasi', games: 'Game', search: 'Telusuri', close: 'Tutup',
  settings: 'Pengaturan', language: 'Bahasa', appearance: 'Tampilan', dark: 'Mode gelap', light: 'Mode terang',
  save: 'Simpan perubahan', saving: 'Menyimpan…', saved: 'Pengaturan tersimpan.', failed: 'Pengaturan gagal disimpan. Coba lagi.',
  back: 'Kembali ke profil', manage: 'Kelola Akun', usernameHint: 'Nama tampilan di ZEN MODS. Tidak mengubah akun Google.',
  saveUsername: 'Simpan username', changePhoto: 'Ganti Foto Profil di Google (tab baru)',
  photoHint: 'Pilih akun Google yang dipakai untuk login. Setelah mengganti foto, keluar lalu masuk kembali untuk memuat foto terbaru.',
  request: 'Request Mod', appName: 'Nama aplikasi', appLink: 'Link aplikasi',
  linkHint: 'Gunakan link HTTPS dari Play Store atau situs aplikasi yang ditemukan lewat Google.',
  modDetails: 'Bagian yang ingin dimodifikasi', description: 'Deskripsi', sending: 'Mengirim…',
  verifying: 'Menunggu verifikasi…', sendRequest: 'Kirim request', vipOnly: 'Khusus VIP',
  featuredAutoplay: 'Putar banner Sorotan otomatis', pauseFeatured: 'Jeda', resumeFeatured: 'Lanjutkan',
  scrollLeft: (title: string) => `Geser ${title} ke kiri`, scrollRight: (title: string) => `Geser ${title} ke kanan`,
  searchApps: 'Cari aplikasi atau game', signIn: 'Masuk', signInDownload: 'Masuk untuk mengunduh',
  downloadApk: 'Unduh APK', download: 'Unduh', featured: 'Sorotan katalog', view: (name: string) => `Lihat ${name}`,
  explore: 'Jelajahi katalog', editor: 'Pilihan Editor', popular: 'Game & Aplikasi Populer',
  noCategory: 'Belum ada aplikasi atau game dalam kategori ini.', primaryNav: 'Navigasi utama', openSearch: 'Buka pencarian',
  inbox: 'Inbox', openInbox: 'Buka Inbox', unread: (count: number) => `Inbox, ${count} pesan belum dibaca`,
  openProfile: 'Buka profil', allApps: 'Semua Aplikasi', catalog: 'Katalog aplikasi dan game ZEN MODS',
  categoryFilter: 'Filter kategori katalog', all: 'Semua', catalogError: 'Katalog belum dapat dimuat. Coba lagi nanti.',
  planUnavailable: 'Paket belum bisa diverifikasi', retry: 'Coba lagi',
  appList: 'Daftar aplikasi', noAppsMatch: 'Tidak ada aplikasi yang cocok dengan pencarian.',
  noApps: 'Belum ada aplikasi dalam pilihan ini.', results: 'Hasil pencarian', noResults: 'Tidak ada hasil yang cocok.',
  privacy: 'Kebijakan Privasi', bottomNav: 'Navigasi bawah', appDetail: 'Detail aplikasi', searchCatalog: 'Telusuri katalog',
  profile: 'Profil akun', rating: 'Rating', size: 'Ukuran', category: 'Kategori', features: 'Fitur modifikasi',
  aboutApp: 'Tentang aplikasi', modUnavailable: 'Mod ini tidak tersedia di katalog.', account: 'Akun ZEN MODS',
  plan: 'Paket', vipDashboard: 'Dashboard VIP', vipHint: 'Paket aktif dan aplikasi khusus VIP',
  signOut: 'Keluar', googleSignIn: 'Masuk dengan Google',
  privacyText: 'Jika masuk dengan Google, ZEN MODS menggunakan identitas akun untuk autentikasi dan menyimpan profil di Supabase. Katalog bisa dibuka tanpa masuk.',
};

const en: typeof id = {
  home: 'Home', apps: 'Apps', games: 'Games', search: 'Search', close: 'Close',
  settings: 'Settings', language: 'Language', appearance: 'Appearance', dark: 'Dark mode', light: 'Light mode',
  save: 'Save changes', saving: 'Saving…', saved: 'Settings saved.', failed: 'Could not save settings. Try again.',
  back: 'Back to profile', manage: 'Manage account', usernameHint: 'Your display name on ZEN MODS. This does not change your Google account.',
  saveUsername: 'Save username', changePhoto: 'Change profile picture on Google (opens in a new tab)',
  photoHint: 'Select the Google account you use to sign in. After changing your picture, sign out and sign in again to see it here.',
  request: 'Request a mod', appName: 'App name', appLink: 'App link',
  linkHint: 'Use an HTTPS link from the Play Store or the app’s website.',
  modDetails: 'What would you like modified?', description: 'Description', sending: 'Sending…',
  verifying: 'Waiting for verification…', sendRequest: 'Send request', vipOnly: 'VIP only',
  featuredAutoplay: 'Autoplay featured banners', pauseFeatured: 'Pause', resumeFeatured: 'Resume',
  scrollLeft: (title) => `Scroll ${title} left`, scrollRight: (title) => `Scroll ${title} right`,
  searchApps: 'Search apps or games', signIn: 'Sign in', signInDownload: 'Sign in to download',
  downloadApk: 'Download APK', download: 'Download', featured: 'Featured', view: (name) => `View ${name}`,
  explore: 'Explore the catalog', editor: 'Editor’s picks', popular: 'Popular apps and games',
  noCategory: 'No apps or games in this category yet.', primaryNav: 'Main navigation', openSearch: 'Open search',
  inbox: 'Inbox', openInbox: 'Open inbox', unread: (count) => `Inbox, ${count} unread ${count === 1 ? 'message' : 'messages'}`,
  openProfile: 'Open profile', allApps: 'All apps', catalog: 'ZEN MODS apps and games catalog',
  categoryFilter: 'Filter by category', all: 'All', catalogError: 'Could not load the catalog. Try again later.',
  planUnavailable: 'Could not verify your plan', retry: 'Try again',
  appList: 'App list', noAppsMatch: 'No apps match your search.',
  noApps: 'No apps in this selection yet.', results: 'Search results', noResults: 'No matching results.',
  privacy: 'Privacy policy', bottomNav: 'Bottom navigation', appDetail: 'App details', searchCatalog: 'Search the catalog',
  profile: 'Account profile', rating: 'Rating', size: 'Size', category: 'Category', features: 'Mod features',
  aboutApp: 'About this app', modUnavailable: 'This mod is not available in the catalog.', account: 'ZEN MODS account',
  plan: 'Plan', vipDashboard: 'VIP dashboard', vipHint: 'Your active plan and VIP-only apps',
  signOut: 'Sign out', googleSignIn: 'Sign in with Google',
  privacyText: 'When you sign in with Google, ZEN MODS uses your account identity to authenticate you and stores your profile in Supabase. You can browse the catalog without signing in.',
};

export type StoreCopy = typeof id;

export function getStoreCopy(language: Language): StoreCopy {
  return language === 'en' ? en : id;
}
