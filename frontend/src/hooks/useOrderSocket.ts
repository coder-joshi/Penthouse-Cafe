import { useEffect, useState } from 'react';
import { useSessionStore } from '../store/useSessionStore';
import { useGuestStore } from '../store/useGuestStore';
import { connectAsGuest, disconnectSocket } from '../lib/socket';

/**
 * useOrderSocket — connects a guest to their table room and listens for
 * real-time order status updates from the admin.
 *
 * Mount this once on the OrderConfirmationPage. It automatically disconnects
 * when the component unmounts.
 *
 * Event: `order:status` → { orderId, status }
 */
export const useOrderSocket = () => {
  const guestTableNumber = useGuestStore((s) => s.tableNumber);
  const sessionTableNumber = useSessionStore((s) => s.tableNumber);
  const tableNumber = guestTableNumber || sessionTableNumber;
  const setOrderStatus = useSessionStore((s) => s.setOrderStatus);

  const [isConnected, setIsConnected] = useState(false);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    if (!tableNumber) {
      setIsConnected(false);
      return;
    }

    const socket = connectAsGuest(tableNumber);

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const handleStatus = ({
      orderId,
      status,
    }: {
      orderId: string;
      status: 'received' | 'preparing' | 'ready' | 'served';
    }) => {
      const currentOrderId = useSessionStore.getState().orderId;
      if (!currentOrderId || currentOrderId === orderId) {
        setOrderStatus(status);
        setLastUpdatedAt(Date.now());
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);
    socket.on('order:status', handleStatus);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
      socket.off('order:status', handleStatus);
      disconnectSocket(socket);
      setIsConnected(false);
    };
  }, [tableNumber, setOrderStatus]);

  return { isConnected, lastUpdatedAt };
};
