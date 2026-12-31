import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldAlert, FileQuestion } from 'lucide-react';

export function ForbiddenPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-[#F7FAFC]">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 text-[#DC2626] flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold text-[#101820]">403 — {t('errors.forbiddenTitle')}</h1>
      <p className="text-sm text-[#64748B] mt-2 max-w-md">
        {t('errors.forbiddenDesc')}
      </p>
      <Link to="/" className="mt-5 px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold">
        {t('common.goHome')}
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-[#F7FAFC]">
      <div className="w-16 h-16 rounded-2xl bg-[#EAF9F6] text-[#007F80] flex items-center justify-center mb-4">
        <FileQuestion className="w-8 h-8" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold text-[#101820]">404 — {t('errors.notFoundTitle')}</h1>
      <p className="text-sm text-[#64748B] mt-2 max-w-md">
        {t('errors.notFoundDesc')}
      </p>
      <Link to="/" className="mt-5 px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold">
        {t('common.goHome')}
      </Link>
    </div>
  );
}
