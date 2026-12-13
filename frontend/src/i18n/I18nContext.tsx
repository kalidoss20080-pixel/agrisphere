import React, { createContext, useContext, useState } from 'react';
import en from './en.json';
import ta from './ta.json';

type Lang = 'en' | 'ta';

const dictionaries: Record<Lang, any> = { en, ta };

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => k,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('agrisphere_lang');
    return saved === 'ta' ? 'ta' : 'en';
  });

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('agrisphere_lang', l);
  };

  const t = (path: string): string => {
    const parts = path.split('.');
    let cur: any = dictionaries[lang];
    for (const p of parts) {
      cur = cur?.[p];
    }
    if (typeof cur === 'string') return cur;
    let fallback: any = dictionaries.en;
    for (const p of parts) {
      fallback = fallback?.[p];
    }
    return typeof fallback === 'string' ? fallback : path;
  };

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);
