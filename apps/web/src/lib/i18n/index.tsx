'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import en from './en.json';
import gu from './gu.json';
import hi from './hi.json';
import mr from './mr.json';

export type Lang = 'en' | 'gu' | 'hi' | 'mr';
export type MessageKey = keyof typeof en;

export const LANGS: { id: Lang; label: string; script: 'latin' | 'gu' | 'deva' }[] = [
  { id: 'en', label: 'English', script: 'latin' },
  { id: 'gu', label: 'ગુજરાતી', script: 'gu' },
  { id: 'hi', label: 'हिंदी', script: 'deva' },
  { id: 'mr', label: 'मराठी', script: 'deva' },
];

/** English and Gujarati are complete; Hindi and Marathi fall back to English for newer strings. */
export const DICTIONARIES: Record<Lang, Partial<Record<MessageKey, string>>> = { en, gu, hi, mr };

const STORAGE_KEY = 'bheed.lang';

/** Replace {name} placeholders. */
export function interpolate(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match,
  );
}

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'hi' || saved === 'mr' || saved === 'en' || saved === 'gu') setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    localStorage.setItem(STORAGE_KEY, next);
  }, []);

  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang,
      t: (key, vars) => interpolate(DICTIONARIES[lang][key] ?? en[key], vars),
    }),
    [lang, setLang],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside <I18nProvider>');
  return context;
}
