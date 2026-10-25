import {
  createContext,
  PropsWithChildren,
  useContext,
  useMemo,
  useState,
} from "react";

import { Language, TranslationKey, translations } from "@/i18n/translations";

type TranslationValues = Record<string, string | number>;

type I18nContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey, values?: TranslationValues) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: PropsWithChildren) {
  const [language, setLanguage] = useState<Language>("bn");

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage: () =>
        setLanguage((current) => (current === "bn" ? "en" : "bn")),
      formatNumber: (number, options) =>
        new Intl.NumberFormat(
          language === "bn" ? "bn-BD" : "en-US",
          options,
        ).format(number),
      t: (key, values) => {
        let result = translations[language][key];
        Object.entries(values ?? {}).forEach(([name, replacement]) => {
          result = result.replaceAll(`{${name}}`, String(replacement));
        });
        return result;
      },
    }),
    [language],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside I18nProvider");
  return value;
}
