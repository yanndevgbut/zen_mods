'use server';

import { cookies } from 'next/headers';
import { featuredAutoplayCookie, isLanguage, isTheme, languageCookie, themeCookie } from '@/lib/preferences';

export async function savePreferences(fields: FormData): Promise<boolean> {
  const language = fields.get('language');
  const theme = fields.get('theme');
  const autoplay = fields.get('featuredAutoplay');
  if (!isLanguage(language) || !isTheme(theme) || (autoplay !== 'on' && autoplay !== 'off')) return false;

  const jar = await cookies();
  const options = { path: '/', maxAge: 365 * 24 * 60 * 60, httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production' };
  jar.set(languageCookie, language, options);
  jar.set(themeCookie, theme, options);
  jar.set(featuredAutoplayCookie, autoplay, options);
  return true;
}
