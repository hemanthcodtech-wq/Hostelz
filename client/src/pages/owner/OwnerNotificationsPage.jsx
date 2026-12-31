import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Timer, Users } from 'lucide-react';
import { toast } from 'sonner';
import { ownerService } from '../../services/owner.service';
import { useAuthStore } from '../../store/useAuthStore';
import { PageSkeleton } from '../../components/common/StateFeedback';
import { formatISTDateTime, getErrorMessage } from '../../utils/format';
import { OwnerFilterTabs } from '../../components/owner/OwnerStitchUI';
import PushNotificationCard from '../../components/pwa/PushNotificationCard';

export default function OwnerNotificationsPage() {
  const queryClient = useQueryClient();
  const { activeOrganizationId } = useAuthStore();
  const [typeFilter, setTypeFilter] = useState('ALL');

  const notifQuery = useQuery({
    queryKey: ['owner', 'notifications', activeOrganizationId, typeFilter],
    queryFn: () => ownerService.listNotifications({ type: typeFilter }),
    enabled: Boolean(activeOrganizationId),
  });

  const markMut = useMutation({
    mutationFn: (id) => ownerService.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['owner', 'notifications'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (notifQuery.isLoading) return <PageSkeleton rows={4} />;
  const notifications = notifQuery.data?.notifications || [];
  const unreadCount = notifQuery.data?.unreadCount || 0;

  return (
    <div className="flex flex-col gap-4 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[#06281F]">Notifications</h1>
          <p className="text-xs text-[#52655F] mt-0.5">
            {unreadCount} unread alert{unreadCount === 1 ? '' : 's'} — leads, holds, and plan reminders
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markMut.isPending}
            onClick={() => markMut.mutate('all')}
            className="min-h-10 px-3.5 rounded-xl bg-[#E6F7F2] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      <PushNotificationCard compact />

      <OwnerFilterTabs
        ariaLabel="Filter notifications by category"
        activeKey={typeFilter}
        onChange={setTypeFilter}
        items={[
          { key: 'ALL', label: 'All' },
          { key: 'LEAD', label: 'Leads' },
          { key: 'HOLD', label: 'Holds' },
          { key: 'SUBSCRIPTION', label: 'Plan & Billing' },
        ]}
      />

      {notifications.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] p-8 flex flex-col items-center text-center gap-2">
          <span className="w-11 h-11 rounded-full bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center">
            <Bell className="w-5 h-5" />
          </span>
          <h2 className="font-heading text-base font-semibold text-[#06281F]">You&apos;re all caught up</h2>
          <p className="text-xs text-[#52655F]">
            New leads, bed holds, cancellations, expiries, and AutoPay reminders show up here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#DEE5E1] divide-y divide-[#DEE5E1] overflow-hidden">
          {notifications.map((n) => {
            const Icon = n.type === 'HOLD' ? Timer : n.type === 'LEAD' ? Users : Bell;
            return (
              <div
                key={n._id}
                className={`p-4 flex items-start gap-3 ${n.isRead ? 'bg-white' : 'bg-[#F3FFF9]'}`}
              >
                <span className="w-10 h-10 rounded-xl bg-[#E6F7F2] text-[#006A62] inline-flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-heading text-sm font-semibold text-[#06281F]">{n.title}</h3>
                    <span className="text-[11px] text-[#52655F] shrink-0">
                      {formatISTDateTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-[#52655F]">{n.message}</p>
                  <div className="flex items-center gap-3 pt-1">
                    {n.actionUrl && (
                      <Link
                        to={n.actionUrl}
                        onClick={() => { if (!n.isRead) markMut.mutate(n._id); }}
                        className="text-xs font-semibold text-[#006A62] hover:underline"
                      >
                        Open →
                      </Link>
                    )}
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => markMut.mutate(n._id)}
                        className="text-xs font-medium text-[#52655F] hover:text-[#06281F] cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
