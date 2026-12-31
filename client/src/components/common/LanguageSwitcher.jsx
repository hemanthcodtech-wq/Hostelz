import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher({ theme = 'dark', compact = false }) {
  const { i18n, t } = useTranslation();
  const current = ['en', 'hi', 'te'].includes(i18n.language) ? i18n.language : 'en';

  const handleChange = (e) => {
    const next = e.target.value;
    i18n.changeLanguage(next);
    try {
      localStorage.setItem('hz_lang', next);
    } catch {
      // ignore storage errors
    }
  };

  const isDark = theme === 'dark';

  return (
    <div className="relative inline-flex items-center shrink-0">
      <Globe
        className={`w-3.5 h-3.5 absolute left-2.5 pointer-events-none ${
          isDark ? 'text-[#02D8B4]' : 'text-[#006A62]'
        }`}
      />
      <select
        aria-label={t('common.language', 'Language')}
        value={current}
        onChange={handleChange}
        className={`pl-7 pr-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition cursor-pointer focus:outline-none ${
          isDark
            ? 'bg-[#10362B] hover:bg-[#164236] border-[#244E42] text-white [&>option]:text-[#06281F]'
            : 'bg-white hover:bg-[#F3FFF9] border-[#D2E7DF] text-[#06281F]'
        }`}
      >
        <option value="en">{compact ? 'EN' : 'English'}</option>
        <option value="hi">{compact ? 'HI' : 'हिन्दी'}</option>
        <option value="te">{compact ? 'TE' : 'తెలుగు'}</option>
      </select>
    </div>
  );
}
