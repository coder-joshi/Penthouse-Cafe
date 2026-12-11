import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useSessionStore } from '../store/useSessionStore';
import { useGuestStore } from '../store/useGuestStore';
import { StatusTracker } from '../components/ui/StatusTracker';
import { MyBillSheet } from '../components/cart/MyBillSheet';
import { useOrderSocket } from '../hooks/useOrderSocket';
import { guestApi } from '../lib/axios';

type OrderStepStatus = 'received' | 'preparing' | 'ready' | 'served';

const STATUS_META: Record<
  OrderStepStatus,
  { icon: string; title: string; subtitle: string; eta: string }
> = {
  received: {
    icon: '✓',
    title: 'Order Placed!',
    subtitle: 'Sent to the kitchen. We will begin preparing shortly.',
    eta: '~20 minutes',
  },
  preparing: {
    icon: '🍳',
    title: 'Preparing Your Order',
    subtitle: 'Our kitchen is freshly cooking your dishes right now.',
    eta: '~12 minutes',
  },
  ready: {
    icon: '🔔',
    title: 'Order Ready!',
    subtitle: 'Plated and heading to your table any moment now.',
    eta: 'Arriving now',
  },
  served: {
    icon: '🍽️',
    title: 'Enjoy Your Meal!',
    subtitle: 'Served to your table. View your bill whenever you are ready.',
    eta: 'Served',
  },
};

export const OrderConfirmationPage = () => {
  const { orderId, orderStatus, setOrderStatus, tableNumber, restaurantSlug } = useSessionStore();
  const { sessionToken } = useGuestStore();
  const [isBillOpen, setIsBillOpen] = useState(false);
  const [justUpdated, setJustUpdated] = useState(false);

  // Connect to socket — live status updates from admin
  const { isConnected, lastUpdatedAt } = useOrderSocket();

  const effectiveStatus: OrderStepStatus =
    orderStatus === 'idle' ? 'received' : orderStatus;
  const meta = STATUS_META[effectiveStatus];

  // Briefly highlight when a real-time WebSocket update arrives
  useEffect(() => {
    if (!lastUpdatedAt) return;
    setJustUpdated(true);
    const timer = setTimeout(() => setJustUpdated(false), 1800);
    return () => clearTimeout(timer);
  }, [lastUpdatedAt]);

  // Fetch the latest order status on mount (in case of page refresh)
  useEffect(() => {
    if (!orderId || !tableNumber) return;

    const fetchLatestStatus = async () => {
      try {
        const res = await guestApi.get(
          `/orders/table/${tableNumber}${restaurantSlug ? `?restaurantSlug=${encodeURIComponent(restaurantSlug)}` : ''}`,
          {
            headers: { 'x-guest-token': sessionToken ?? '' },
          }
        );
        const orders = res.data.data;
        const currentOrder = orders.find(
          (o: { _id: string; status: OrderStepStatus }) => o._id === orderId
        );
        if (currentOrder) {
          setOrderStatus(currentOrder.status);
        }
      } catch (error) {
        console.error('Failed to sync order status on mount', error);
      }
    };

    fetchLatestStatus();
  }, [orderId, tableNumber, sessionToken, setOrderStatus]);

  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center bg-linen relative overflow-hidden py-10 px-4">
      {/* Subtle background pattern */}
      <div
        className="absolute inset-0 opacity-[0.03] pointer-events-none"
        style={{
          backgroundImage:
            'repeating-linear-gradient(45deg, #000 0, #000 1px, transparent 1px, transparent 10px)',
        }}
      />

      <div className="max-w-md w-full mx-auto z-10">
        <div
          className={`bg-paper relative p-8 rounded-[6px] shadow-lg ticket-edge-top ticket-edge-bottom flex flex-col items-center text-center transition-shadow duration-500 ${
            justUpdated ? 'ring-2 ring-brass/50 shadow-xl' : ''
          }`}
        >
          {/* Live Socket Indicator */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-linen text-[11px] font-mono uppercase tracking-wider text-charcoal-text/70 mb-5">
            <span
              className={`w-2 h-2 rounded-full ${
                isConnected ? 'bg-emerald-500 motion-safe:animate-pulse' : 'bg-amber-500'
              }`}
            />
            <span>{isConnected ? 'Live Tracking' : 'Connecting…'}</span>
          </div>

          {/* Animated Status Icon */}
          <div
            key={`icon-${effectiveStatus}`}
            className="bg-brass/10 text-brass w-16 h-16 rounded-full flex items-center justify-center mb-2 animate-pop"
          >
            <span className="text-2xl font-bold">{meta.icon}</span>
          </div>

          {/* Animated Status Heading & Subtitle */}
          <div key={`copy-${effectiveStatus}`} className="animate-fade-in">
            <h1 className="fraunces-display text-3xl text-charcoal-text mt-3">
              {meta.title}
            </h1>
            <p className="text-charcoal-text/60 text-sm font-body mt-1.5 max-w-xs mx-auto leading-relaxed">
              {meta.subtitle}
            </p>
          </div>

          <div className="font-mono text-brass text-xl font-bold tracking-wider mt-4 tabular-nums">
            #{orderId?.slice(-6).toUpperCase() || 'TT-0042'}
          </div>

          <div className="font-mono text-charcoal-text/50 text-sm mt-1">
            Table {tableNumber || '12'}
          </div>

          <div className="w-full border-t border-dashed border-charcoal-text/15 my-6" />

          <div className="flex flex-col items-center w-full mb-6">
            <span className="font-body text-xs uppercase tracking-wider text-charcoal-text/40 mb-1">
              Status Estimate
            </span>
            <span
              key={`eta-${effectiveStatus}`}
              className="font-mono text-charcoal-text text-lg animate-fade-in tabular-nums"
            >
              {meta.eta}
            </span>
          </div>

          <div className="w-full mb-6 text-left">
            <StatusTracker status={effectiveStatus} />
          </div>

          <div className="w-full border-t border-dashed border-charcoal-text/15 my-6" />

          <Link
            to={restaurantSlug && tableNumber ? `/r/${restaurantSlug}/t/${tableNumber}/menu` : '/'}
            className="bg-linen text-charcoal-text w-full py-3 rounded-[6px] font-body font-medium text-center block mb-3 hover:bg-linen/80 transition-colors"
          >
            Order More
          </Link>

          <button
            onClick={() => setIsBillOpen(true)}
            disabled={orderStatus !== 'served'}
            className={`w-full py-3 rounded-[6px] font-body font-medium text-center block transition-all duration-300 ${
              orderStatus === 'served'
                ? 'bg-brass text-ink hover:bg-brass/90 animate-pop'
                : 'bg-brass/30 text-charcoal-text/50 cursor-not-allowed'
            }`}
          >
            {orderStatus === 'served' ? 'View Bill & Checkout' : 'Checkout (Wait for Order)'}
          </button>

          <p className="text-charcoal-text/40 text-xs text-center mt-6">
            {orderStatus === 'served'
              ? 'Thank you for dining with us!'
              : 'This page updates automatically as your order progresses'}
          </p>
        </div>
      </div>
      <MyBillSheet isOpen={isBillOpen} onClose={() => setIsBillOpen(false)} />
    </div>
  );
};
