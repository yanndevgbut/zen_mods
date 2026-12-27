export type VipTutorial = {
  id: string;
  title: string;
  description: string;
  video_url: string;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
};

export type VipTutorialInput = Pick<VipTutorial, 'title' | 'description' | 'video_url' | 'sort_order' | 'is_published'>;

const titleMax = 120;
const descriptionMax = 1000;
const urlMax = 2048;

const controlChar = /[\u0000-\u001f\u007f]/u;

export function httpsVideoUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const raw = value.trim();
  if (!raw || raw.length > urlMax || controlChar.test(raw) || /\s/.test(raw)) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function parseTutorialInput(fields: FormData): { input: VipTutorialInput } | { error: string } {
  const title = String(fields.get('title') ?? '').trim();
  const description = String(fields.get('description') ?? '').trim();
  const sortOrderRaw = String(fields.get('sort_order') ?? '').trim();
  const isPublished = fields.get('is_published') === 'on';
  const videoUrl = httpsVideoUrl(fields.get('video_url'));

  if (!title || title.length > titleMax || controlChar.test(title)) {
    return { error: `Masukkan judul 1–${titleMax} karakter tanpa karakter kontrol.` };
  }
  if (description.length > descriptionMax || controlChar.test(description)) {
    return { error: `Deskripsi maksimal ${descriptionMax} karakter tanpa karakter kontrol.` };
  }
  if (!videoUrl) return { error: 'Masukkan link video https yang valid (MediaFire, Drive, YouTube, atau host lain).' };
  const sortOrder = /^\d{1,4}$/.test(sortOrderRaw) ? Number(sortOrderRaw) : 0;
  return { input: { title, description, video_url: videoUrl, sort_order: sortOrder, is_published: isPublished } };
}
