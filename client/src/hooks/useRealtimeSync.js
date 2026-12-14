import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAuthStore } from '../store/useAuthStore';
import { connectSocket, disconnectSocket } from '../services/socket';

export function useRealtimeSync() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  useEffect(() => {
    if (!accessToken || !user) {
      disconnectSocket();
      return;
    }

    const sock = connectSocket(accessToken);
    if (!sock) return;

    const handleNotification = (notif) => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      if (notif?.title) {
        toast.info(notif.title, { description: notif.message });
      }
    };

    const handleBooking = () => {
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'dashboard'] });
    };

    const handleInventory = () => {
      queryClient.invalidateQueries({ queryKey: ['property'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'inventory'] });
    };

    const handleStay = () => {
      queryClient.invalidateQueries({ queryKey: ['my-stay'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
    };

    const handleComplaint = () => {
      queryClient.invalidateQueries({ queryKey: ['complaints'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'complaints'] });
    };

    const handlePayment = () => {
      queryClient.invalidateQueries({ queryKey: ['rent-account'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      queryClient.invalidateQueries({ queryKey: ['owner', 'rent'] });
    };

    const handleCommunity = () => {
      queryClient.invalidateQueries({ queryKey: ['community'] });
    };

    sock.on('notification:new', handleNotification);
    sock.on('booking:new', handleBooking);
    sock.on('booking:updated', handleBooking);
    sock.on('inventory:updated', handleInventory);
    sock.on('stay:activated', handleStay);
    sock.on('complaint:new', handleComplaint);
    sock.on('complaint:updated', handleComplaint);
    sock.on('payment:confirmed', handlePayment);
    sock.on('community:message', handleCommunity);

    return () => {
      sock.off('notification:new', handleNotification);
      sock.off('booking:new', handleBooking);
      sock.off('booking:updated', handleBooking);
      sock.off('inventory:updated', handleInventory);
      sock.off('stay:activated', handleStay);
      sock.off('complaint:new', handleComplaint);
      sock.off('complaint:updated', handleComplaint);
      sock.off('payment:confirmed', handlePayment);
      sock.off('community:message', handleCommunity);
    };
  }, [accessToken, user, queryClient]);
}
