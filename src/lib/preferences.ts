export type Language = 'id' | 'en';
export type Theme = 'dark' | 'light';
export type Preferences = { language: Language; theme: Theme; featuredAutoplay: boolean };

export const languageCookie = 'zen-language';
export const themeCookie = 'zen-theme';
export const featuredAutoplayCookie = 'zen-featured-autoplay';
export const defaultPreferences: Preferences = { language: 'id', theme: 'dark', featuredAutoplay: true };

export function isLanguage(value: unknown): value is Language {
  return value === 'id' || value === 'en';
}

export function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light';
}

export function parsePreferences(language: unknown, theme: unknown, featuredAutoplay?: unknown): Preferences {
  return {
    language: isLanguage(language) ? language : defaultPreferences.language,
    theme: isTheme(theme) ? theme : defaultPreferences.theme,
    featuredAutoplay: featuredAutoplay !== 'off',
  };
}
