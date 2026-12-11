import { useEffect, useState, useCallback } from 'react';
import { useAuthStore } from '../store/useAuthStore';
import { connectAsAdmin, disconnectSocket } from '../lib/socket';

export interface LiveOrder {
  _id: string;
  tableNumber: string;
  restaurantSlug: string;
  guest: {
    _id: string;
    name: string;
    tableNumber: string;
  };
  items: Array<{
    menuItemId: string;
    name: string;
    price: number;
    quantity: number;
    customizations: Array<{ label: string; value: string; extraPrice: number }>;
    specialInstructions: string;
  }>;
  subtotal: number;
  tax: number;
  total: number;
  specialInstructions: string;
  status: 'received' | 'preparing' | 'ready' | 'served';
  createdAt: string;
}

/**
 * useAdminSocket — connects to the admin room and accumulates incoming orders
 * in local state. Also handles status updates for orders already in the list.
 *
 * Mount this on the Admin Dashboard / LiveOrdersPage.
 */
export const useAdminSocket = (initialOrders: LiveOrder[] = []) => {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [orders, setOrders] = useState<LiveOrder[]>(initialOrders);
  const [isConnected, setIsConnected] = useState(false);

  // Allow parent to seed initial orders from HTTP fetch
  const seedOrders = useCallback((fetched: LiveOrder[]) => {
    setOrders(fetched);
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setIsConnected(false);
      return;
    }

    const socket = connectAsAdmin(accessToken);

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    // New order arrives — prepend without duplicating
    const handleNewOrder = (order: LiveOrder) => {
      setOrders((prev) =>
        prev.some((o) => o._id === order._id) ? prev : [order, ...prev]
      );
    };

    // Status updated by this or another admin — sync in list
    const handleOrderStatus = ({
      orderId,
      status,
    }: {
      orderId: string;
      status: LiveOrder['status'];
    }) => {
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? { ...o, status } : o))
      );
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleDisconnect);
    socket.on('order:new', handleNewOrder);
    socket.on('order:status', handleOrderStatus);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleDisconnect);
      socket.off('order:new', handleNewOrder);
      socket.off('order:status', handleOrderStatus);
      disconnectSocket(socket);
      setIsConnected(false);
    };
  }, [accessToken]);

  return { orders, setOrders, seedOrders, isConnected };
};
