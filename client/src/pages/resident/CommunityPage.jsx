import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Lock, ShieldCheck, Users } from 'lucide-react';
import { residentService } from '../../services/resident.service';
import { connectService } from '../../services/connect.service';
import HostelChannelPanel from '../../components/resident/HostelChannelPanel';
import ConnectNearbyPanel from '../../components/connect/ConnectNearbyPanel';
import ConnectChatsPanel from '../../components/connect/ConnectChatsPanel';
import ConnectGroupsPanel from '../../components/connect/ConnectGroupsPanel';

export default function CommunityPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState('NEARBY');
  const [pendingPeerUserId, setPendingPeerUserId] = useState(null);

  const stayQuery = useQuery({
    queryKey: ['my-stay'],
    queryFn: residentService.getMyStay,
  });

  const connectProfileQuery = useQuery({
    queryKey: ['connect', 'profile'],
    queryFn: connectService.getProfile,
  });

  const isAdult = Boolean(connectProfileQuery.data?.profile?.ageConfirmed18Plus);

  const reqBadgeQuery = useQuery({
    queryKey: ['connect', 'requests'],
    queryFn: connectService.listRequests,
    enabled: isAdult,
    retry: false,
  });

  const activeStay = stayQuery.data?.activeStayDetails || null;
  const hostelName = activeStay?.property?.name || '';
  const isEliteHostel = Boolean(activeStay && activeStay.eliteEnabled !== false);
  const incomingCount = reqBadgeQuery.data?.incoming?.length || 0;

  return (
    <div className="bg-[#F4F8F6] min-h-full pb-24">
      <div className="max-w-4xl mx-auto px-0 md:px-6 lg:px-8 pt-0 md:pt-6 space-y-5">
        <header className="bg-[#06281F] text-white px-5 pt-5 pb-6 rounded-b-[28px] md:rounded-3xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#02D8B4]">
                {t('connect.eyebrow')}
              </p>
              <h1 className="font-heading text-2xl font-semibold mt-0.5">{t('connect.title')}</h1>
              <p className="text-xs text-[#ABCEC0] mt-1">
                {isEliteHostel
                  ? t('connect.subtitleElite', { hostel: hostelName })
                  : t('connect.subtitleGeneral')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#16362C] border border-[#2D4D42] px-3 py-1 text-[11px] text-[#02D8B4] shrink-0">
              <Lock className="w-3 h-3" /> {t('connect.adultPrivateBadge')}
            </span>
          </div>
        </header>

        <div className="px-4 md:px-0 space-y-5">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Connect sections">
            {[
              { key: 'NEARBY', label: t('connect.tabNearby') },
              {
                key: 'CHATS',
                label: incomingCount > 0 ? t('connect.tabChatsCount', { count: incomingCount }) : t('connect.tabChats'),
              },
              { key: 'GROUPS', label: t('connect.tabGroups') },
              { key: 'CHANNEL', label: t('connect.tabChannel') },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`min-h-10 px-4 rounded-full text-xs font-medium border transition cursor-pointer whitespace-nowrap ${
                  activeTab === tab.key
                    ? 'bg-[#06281F] text-white border-[#06281F]'
                    : 'bg-white text-[#06281F] border-[#DEE5E1] hover:bg-[#F3FFF9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'NEARBY' ? (
            <ConnectNearbyPanel
              onOpenChat={(peerUserId) => {
                setPendingPeerUserId(peerUserId);
                setActiveTab('CHATS');
              }}
            />
          ) : activeTab === 'CHATS' ? (
            <ConnectChatsPanel
              initialPeerUserId={pendingPeerUserId}
              onConsumedInitialPeer={() => setPendingPeerUserId(null)}
            />
          ) : activeTab === 'GROUPS' ? (
            <ConnectGroupsPanel />
          ) : !activeStay ? (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center flex flex-col items-center gap-3">
              <span className="w-14 h-14 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <Users className="w-7 h-7" />
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                Check in at an Elite hostel to unlock its channel
              </h2>
              <p className="text-sm text-[#52655F] max-w-md">
                You can still use Nearby People right now without staying at a hostel.
              </p>
              <Link
                to="/explore"
                className="min-h-11 px-5 rounded-2xl bg-[#006A62] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#06281F] transition"
              >
                <span>Explore Hostels</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </section>
          ) : !isEliteHostel ? (
            <section className="bg-white border border-[#DEE5E1] rounded-3xl p-8 text-center flex flex-col items-center gap-3">
              <span className="w-14 h-14 rounded-2xl bg-[#E6F7F2] text-[#006A62] flex items-center justify-center">
                <Lock className="w-7 h-7" />
              </span>
              <h2 className="font-heading text-lg font-semibold text-[#06281F]">
                Hostel community channel is on Elite
              </h2>
              <p className="text-sm text-[#52655F] max-w-md">
                {activeStay.myStayLockedMessage ||
                  `${hostelName} does not currently have the Elite plan enabled for its community channel. Your stay details remain available in My Stay.`}
              </p>
              <Link
                to="/my-stay"
                className="min-h-11 px-5 rounded-2xl bg-[#006A62] text-white text-sm font-semibold inline-flex items-center gap-1.5 hover:bg-[#06281F] transition"
              >
                Back to My Stay
              </Link>
            </section>
          ) : (
            <HostelChannelPanel />
          )}

          <div className="bg-[#E6F7F2] border border-[#D2E7DF] rounded-2xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#006A62] shrink-0 mt-0.5" />
            <p className="text-xs text-[#06281F] leading-relaxed">
              {t('connect.privacyNote')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
