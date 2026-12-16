import { create } from 'zustand';
import { en, type TranslationKey } from './en';
import { te } from './te';
export { en, te };
export type { TranslationKey };
export type Lang = 'en' | 'te';
const dicts: Record<Lang, Record<TranslationKey, string>> = { en, te };

function initialLang(): Lang {
  // Web deep link ?lang=te (used for screenshots / sharing); native defaults en.
  try {
    const g = globalThis as { location?: { search?: string }; localStorage?: Storage };
    const q = g.location?.search ?? '';
    const m = /[?&]lang=(te|en)/.exec(q);
    if (m) return m[1] as Lang;
    const saved = g.localStorage?.getItem('rythulink.lang');
    if (saved === 'te' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return 'en';
}

interface LangState { lang: Lang; setLang: (l: Lang) => void; }
export const useLangStore = create<LangState>((set) => ({
  lang: initialLang(),
  setLang: (lang) => {
    try { (globalThis as { localStorage?: Storage }).localStorage?.setItem('rythulink.lang', lang); } catch { /* ignore */ }
    set({ lang });
  },
}));

export function translate(lang: Lang, key: TranslationKey, params?: Record<string, string | number>): string {
  let s = dicts[lang][key] ?? en[key] ?? key;
  if (params) for (const [k, v] of Object.entries(params)) s = s.split(`{${k}}`).join(String(v));
  return s;
}
/** Localise demo/API time strings like "today 8:30 AM" / "8:00 AM – 8:00 PM". */
export function localiseTime(lang: Lang, value: string): string {
  if (lang === 'en') return value;
  return value
    .replace(/\btoday\b/g, translate(lang, 'todayLabel'))
    .replace(/\byesterday\b/g, translate(lang, 'yesterdayLabel'))
    .replace(/\bjust now\b/g, translate(lang, 'justNow'))
    .replace(/\bAM\b/g, translate(lang, 'amLabel'))
    .replace(/\bPM\b/g, translate(lang, 'pmLabel'));
}

export function useT() {
  const lang = useLangStore((s) => s.lang);
  return { lang, t: (key: TranslationKey, params?: Record<string, string | number>) => translate(lang, key, params) };
}
