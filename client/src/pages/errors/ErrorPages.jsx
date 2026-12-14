import { Link } from 'react-router-dom';
import { ShieldAlert, FileQuestion } from 'lucide-react';

export function ForbiddenPage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-[#F7FAFC]">
      <div className="w-16 h-16 rounded-2xl bg-rose-50 text-[#DC2626] flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold text-[#101820]">403 — Access Restricted</h1>
      <p className="text-sm text-[#64748B] mt-2 max-w-md">
        Your current account does not hold the required role or organization membership to access this portal.
      </p>
      <Link to="/" className="mt-5 px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold">
        Return to Marketplace Home
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <div className="min-h-dvh flex flex-col items-center justify-center p-6 text-center bg-[#F7FAFC]">
      <div className="w-16 h-16 rounded-2xl bg-[#EAF9F6] text-[#007F80] flex items-center justify-center mb-4">
        <FileQuestion className="w-8 h-8" />
      </div>
      <h1 className="font-heading text-3xl font-extrabold text-[#101820]">404 — Page Not Found</h1>
      <p className="text-sm text-[#64748B] mt-2 max-w-md">
        The Hostelzzz screen you are looking for moved or does not exist.
      </p>
      <Link to="/" className="mt-5 px-5 py-2.5 rounded-xl hz-primary-gradient text-white text-sm font-bold">
        Go Home
      </Link>
    </div>
  );
}
