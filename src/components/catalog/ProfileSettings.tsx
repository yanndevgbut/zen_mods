'use client';

import { useActionState, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { savePreferences } from '@/app/(store)/preferences-actions';
import type { Preferences } from '@/lib/preferences';
import { getStoreCopy } from './store-copy';

export function ProfileSettings({ preferences, back }: { preferences: Preferences; back: () => void }) {
  const text = getStoreCopy(preferences.language);
  const [draft, setDraft] = useState(preferences);
  const [result, save, pending] = useActionState(async (_previous: boolean | null, fields: FormData) => {
    try {
      return await savePreferences(fields);
    } catch {
      return false;
    }
  }, null);

  return <>
    <button type="button" className="store-account-back" onClick={back}><ChevronLeft size={18} aria-hidden /> {text.back}</button>
    <h2>{text.settings}</h2>
    <form className="store-account-form store-preference-form" action={save}>
      <fieldset disabled={pending}>
        <legend>{text.language}</legend>
        <label><input type="radio" name="language" value="id" checked={draft.language === 'id'} onChange={() => setDraft({ ...draft, language: 'id' })} required /> <span lang="id">Bahasa Indonesia</span></label>
        <label><input type="radio" name="language" value="en" checked={draft.language === 'en'} onChange={() => setDraft({ ...draft, language: 'en' })} /> <span lang="en">English</span></label>
      </fieldset>
      <fieldset disabled={pending}>
        <legend>{text.appearance}</legend>
        <label><input type="radio" name="theme" value="dark" checked={draft.theme === 'dark'} onChange={() => setDraft({ ...draft, theme: 'dark' })} required /> {text.dark}</label>
        <label><input type="radio" name="theme" value="light" checked={draft.theme === 'light'} onChange={() => setDraft({ ...draft, theme: 'light' })} /> {text.light}</label>
      </fieldset>
      <fieldset disabled={pending}>
        <label className="store-autoplay-option">
          <span>{text.featuredAutoplay}</span>
          <input type="checkbox" role="switch" checked={draft.featuredAutoplay} onChange={(event) => setDraft({ ...draft, featuredAutoplay: event.target.checked })} />
        </label>
        <input type="hidden" name="featuredAutoplay" value={draft.featuredAutoplay ? 'on' : 'off'} />
      </fieldset>
      <button className="store-download store-download-large" disabled={pending}>{pending ? text.saving : text.save}</button>
      {result !== null && <p role={result ? 'status' : 'alert'}>{result ? text.saved : text.failed}</p>}
    </form>
  </>;
}
