import { Languages } from 'lucide-react';
import { ui, useUiLanguage } from './ui';
import { chooseUiLanguage, languageName, UI_LANGUAGES } from './uiLanguage';

/** Settings row that switches the page's own words (not the caption languages) */
export function UiLanguagePicker({ darkMode }: { darkMode: boolean }) {
  const current = useUiLanguage();
  return (
    <section className="space-y-2">
      <label className="flex items-center gap-2 font-semibold text-sm" htmlFor="oh-ui-language">
        <Languages className="w-4 h-4 text-[#5843A5] dark:text-[#A78BFA]" aria-hidden="true" />
        {ui('uiLanguagePicker.pageLanguage')}
      </label>
      <p className={`text-sm ${darkMode ? 'text-[#94A3B8]' : 'text-slate-600'}`}>{ui('uiLanguagePicker.hint')}</p>
      <select
        id="oh-ui-language"
        value={current}
        className={`w-full max-w-sm rounded-[2px] border px-2.5 py-1.5 text-sm font-medium outline-none cursor-pointer [&>option]:text-[#0F172A] ${
          darkMode ? 'border-[#2B3952] bg-[#111827] text-[#F8FAFC]' : 'border-[#CBD5E1] bg-white text-slate-900'
        }`}
        onChange={(event) => void chooseUiLanguage(event.target.value)}
      >
        {UI_LANGUAGES.map((option) => {
          // Each language under its own name, so anyone can find theirs, then its name in the page's language
          const local = languageName(option.code, { label: true });
          return (
            <option key={option.code} value={option.code} lang={option.code} dir={option.dir}>
              {local === option.nativeName ? option.nativeName : `${option.nativeName} · ${local}`}
            </option>
          );
        })}
      </select>
      {current !== 'en' && (
        <p className={`text-xs ${darkMode ? 'text-[#94A3B8]' : 'text-slate-600'}`}>{ui('uiLanguagePicker.drafted')}</p>
      )}
    </section>
  );
}
