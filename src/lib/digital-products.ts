import { isCatalogIconUrl } from '@/lib/catalog-assets';

export type DigitalProductStatus = 'active' | 'inactive';

export type DigitalProduct = {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  icon_url: string | null;
  status: DigitalProductStatus;
  created_at: string;
  updated_at: string;
};

export type ProductInput = Pick<DigitalProduct, 'name' | 'slug' | 'description' | 'price' | 'icon_url' | 'status'>;

export const productNameMax = 120;
export const productPriceMax = 100000000;

const controlChar = /[\u0000-\u001f\u007f]/u;
const descriptionControlChar = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function productSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 120);
}

export function isValidProductSlug(value: string) {
  return value.length > 0 && value.length <= 120 && slugPattern.test(value);
}

export function parseProductInput(fields: FormData): { input: ProductInput } | { error: string } {
  const name = String(fields.get('name') ?? '').trim();
  const description = String(fields.get('description') ?? '').trim();
  const rawSlug = String(fields.get('slug') ?? '').trim().toLowerCase();
  const rawPrice = String(fields.get('price') ?? '').trim();
  const rawIcon = String(fields.get('icon_url') ?? '').trim();
  const status = fields.get('status') === 'inactive' ? 'inactive' : 'active';

  if (!name || name.length > productNameMax || controlChar.test(name)) {
    return { error: `Masukkan nama produk 1-${productNameMax} karakter tanpa karakter kontrol.` };
  }
  if (!description) {
    return { error: 'Masukkan deskripsi produk.' };
  }
  if (descriptionControlChar.test(description)) {
    return { error: 'Deskripsi produk mengandung karakter kontrol yang tidak didukung.' };
  }
  const slug = rawSlug || productSlug(name);
  if (!isValidProductSlug(slug)) return { error: 'Slug tidak valid. Gunakan huruf kecil, angka, dan tanda hubung.' };
  if (!/^\d{1,9}$/.test(rawPrice) || Number(rawPrice) > productPriceMax) {
    return { error: `Masukkan harga rupiah 0-${productPriceMax} tanpa titik atau koma.` };
  }
  if (rawIcon && !isCatalogIconUrl(rawIcon)) {
    return { error: 'URL icon harus berupa URL gambar https atau path lokal.' };
  }

  return { input: { name, slug, description, price: Number(rawPrice), icon_url: rawIcon || null, status } };
}
