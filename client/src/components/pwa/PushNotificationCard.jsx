import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { appEnv } from '../../config/env';
import { authService } from '../../services/auth.service';
import { getErrorMessage } from '../../utils/format';
import { isNativeApp } from '../../utils/nativeBridge';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function PushNotificationCard({ compact = false }) {
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [config, setConfig] = useState({ loaded: false, enabled: false, publicKey: '' });
  const [subscribed, setSubscribed] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!supported) return undefined;
    let active = true;

    authService
      .getPushConfig()
      .then((data) => {
        if (!active) return;
        setConfig({
          loaded: true,
          enabled: Boolean(data?.enabled && data?.publicKey),
          publicKey: data?.publicKey || '',
        });
      })
      .catch(() => {
        if (active) setConfig({ loaded: true, enabled: false, publicKey: '' });
      });

    navigator.serviceWorker.getRegistration('/sw.js').then((reg) => {
      if (!active || !reg) return;
      reg.pushManager.getSubscription().then((sub) => {
        if (active) setSubscribed(Boolean(sub));
      });
    });

    return () => {
      active = false;
    };
  }, [supported]);

  if (isNativeApp() || !supported || !config.loaded) return null;

  const handleEnable = async () => {
    if (!config.enabled && !appEnv.standaloneDemo) {
      toast.info('Web Push keys are not configured on this server yet.');
      return;
    }

    setBusy(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') {
        toast.error('Notification permission was denied in your browser settings.');
        return;
      }

      if (appEnv.standaloneDemo) {
        setSubscribed(true);
        toast.success('Push alerts enabled (demo preview mode).');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(config.publicKey),
        });
      }

      await authService.subscribePush(subscription.toJSON());
      setSubscribed(true);
      toast.success('Instant push notifications enabled!');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not enable push notifications on this device.'));
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration('/sw.js');
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      const endpoint = sub?.endpoint || '';
      if (sub) {
        await sub.unsubscribe().catch(() => {});
      }
      if (!appEnv.standaloneDemo) {
        await authService.unsubscribePush(endpoint).catch(() => {});
      }
      setSubscribed(false);
      toast.success('Push notifications turned off for this device.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not turn off push notifications.'));
    } finally {
      setBusy(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      await authService.sendTestPush();
      toast.success('Test notification sent! Check your device alerts.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not send test push notification.'));
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      className={`rounded-2xl border ${
        subscribed ? 'bg-[#E6F7F2] border-[#B8E5D7]' : 'bg-white border-[#DEE5E1]'
      } ${compact ? 'p-3.5' : 'p-4'} flex flex-wrap items-center justify-between gap-3`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            subscribed ? 'bg-[#02D8B4]/25 text-[#006A62]' : 'bg-[#F3FFF9] text-[#006A62]'
          }`}
        >
          {subscribed ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
        </span>
        <div className="min-w-0">
          <p className="font-heading text-sm font-semibold text-[#06281F]">
            Instant phone &amp; browser alerts
          </p>
          <p className="text-xs text-[#52655F] leading-snug">
            {permission === 'denied'
              ? 'Blocked in browser settings. Enable notifications to receive alerts.'
              : subscribed
                ? 'Active on this device — you will get alerts for holds, leads, and updates.'
                : config.enabled || appEnv.standaloneDemo
                  ? 'Turn on push alerts for bed holds, owner leads, and instant updates.'
                  : 'Push notifications will activate once server VAPID keys are configured.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {subscribed && !appEnv.standaloneDemo && (
          <button
            type="button"
            disabled={testing}
            onClick={handleSendTest}
            className="h-9 px-3 rounded-xl bg-white border border-[#D2E7DF] text-[#006A62] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[#F3FFF9] disabled:opacity-60"
          >
            {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Test
          </button>
        )}

        {subscribed ? (
          <button
            type="button"
            disabled={busy}
            onClick={handleDisable}
            className="h-9 px-3.5 rounded-xl bg-white border border-[#DEE5E1] text-[#06281F] text-xs font-semibold cursor-pointer hover:bg-[#F4F8F6] disabled:opacity-60"
          >
            {busy ? 'Turning off...' : 'Turn off'}
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || permission === 'denied' || (!config.enabled && !appEnv.standaloneDemo)}
            onClick={handleEnable}
            className="h-9 px-3.5 rounded-xl bg-[#06281F] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:opacity-95 disabled:bg-[#DEE5E1] disabled:text-[#52655F] disabled:cursor-not-allowed"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Enable alerts
          </button>
        )}
      </div>
    </div>
  );
}
