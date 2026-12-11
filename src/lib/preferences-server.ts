import 'server-only';
import { cookies } from 'next/headers';
import { featuredAutoplayCookie, languageCookie, parsePreferences, themeCookie } from './preferences';

export async function getPreferences() {
  const jar = await cookies();
  return parsePreferences(jar.get(languageCookie)?.value, jar.get(themeCookie)?.value, jar.get(featuredAutoplayCookie)?.value);
}
