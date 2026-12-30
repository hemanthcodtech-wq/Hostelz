import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Lock, MessageSquare, ShieldCheck, Users } from 'lucide-react';
import { residentService } from '../../services/resident.service';

export default function CommunityPage() {
  const [activeTab, setActiveTab] = useState('CHANNELS');

  const stayQuery = useQuery({
    queryKey: ['my-stay'],
    queryFn: residentService.getMyStay,
  });

  const activeStay = stayQuery.data?.activeStayDetails || null;
  const hostelName = activeStay?.property?.name || '';

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-4xl mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-5">
        <header className="bg-[#06281F] text-white px-5 pt-5 pb-6 rounded-b-[28px] md:rounded-3xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                HOSTELZZZ CONNECT
              </p>
              <h1 className="font-heading text-2xl font-semibold mt-0.5">Connect</h1>
              <p className="text-xs text-[#ABCEC0] mt-1">
                {hostelName
                  ? `Same-hostel community & resident network for ${hostelName}.`
                  : 'Meet residents staying in your hostel once you have an active stay.'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16362C] border border-[#2D4D42] px-3 py-1 text-[11px] text-[#02D8B4] shrink-0">
              <Lock className="w-3 h-3" /> Private
            </span>
          </div>
        </header>

        <div className="px-4 md:px-0 space-y-5">
          {!activeStay ? (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center flex flex-col items-center gap-3">
              <span className="w-14 h-14 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <Users className="w-7 h-7" />
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                No active stay linked yet
              </h2>
              <p className="text-sm text-[#52655F] max-w-md">
                Hostelzzz Connect unlocks for residents with an active stay at an eligible hostel.
                Once checked in, your hostel channel and resident connections will appear here.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <Link
                  to="/explore"
                  className="min-h-11 px-5 rounded-2xl bg-[#006A62] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#06281F] transition"
                >
                  <span>Explore Hostels</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/my-stay"
                  className="min-h-11 px-5 rounded-2xl bg-white border border-[#DEE5E1] text-[#06281F] text-sm font-medium inline-flex items-center hover:bg-[#F3FFF9] transition"
                >
                  View My Stay
                </Link>
              </div>
            </section>
          ) : (
            <>
              <div className="flex items-center gap-2" role="tablist">
                {[
                  { key: 'CHANNELS', label: 'Channels & Chats' },
                  { key: 'CONNECTIONS', label: 'Connections' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={activeTab === tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`min-h-10 px-4 rounded-full text-xs font-medium border transition cursor-pointer ${
                      activeTab === tab.key
                        ? 'bg-[#06281F] text-white border-[#06281F]'
                        : 'bg-white text-[#06281F] border-[#DEE5E1] hover:bg-[#F3FFF9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activeTab === 'CHANNELS' ? (
                <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center flex flex-col items-center gap-2.5">
                  <span className="w-12 h-12 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                    <MessageSquare className="w-6 h-6" />
                  </span>
                  <h2 className="font-heading text-base font-semibold text-[#06281F]">
                    No messages yet
                  </h2>
                  <p className="text-xs text-[#52655F] max-w-sm">
                    Official updates from {hostelName} and private resident chats will show up here once enabled for your hostel.
                  </p>
                </section>
              ) : (
                <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center flex flex-col items-center gap-2.5">
                  <span className="w-12 h-12 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </span>
                  <h2 className="font-heading text-base font-semibold text-[#06281F]">
                    No connections yet
                  </h2>
                  <p className="text-xs text-[#52655F] max-w-sm">
                    Verified resident discovery and end-to-end encrypted direct messaging are coming soon for {hostelName}.
                  </p>
                </section>
              )}
            </>
          )}

          <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
            <p className="text-xs text-[#06281F] leading-relaxed">
              Your mobile number and email address are never shared automatically on Connect.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
