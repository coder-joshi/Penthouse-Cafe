import { Outlet, useLocation, useParams } from 'react-router-dom';
import { FloatingTicketBar } from '../components/cart/FloatingTicketBar';

export const RestaurantLayout = () => {
  const location = useLocation();
  const { restaurantSlug, tableNumber } = useParams();

  // Clean up paths for comparison (remove trailing slashes)
  const currentPath = location.pathname.replace(/\/$/, '');
  const landingPath = `/r/${restaurantSlug}/t/${tableNumber}`;
  const registerPath = `${landingPath}/register`;
  const confirmationPath = `${landingPath}/order-confirmation`;

  const isLandingPage = currentPath === landingPath;
  const isRegisterPage = currentPath === registerPath;
  const isConfirmationPage = currentPath === confirmationPath;
  const isFullBleedPage = isLandingPage || isRegisterPage || isConfirmationPage;

  return (
    <div className={`min-h-dvh w-full flex flex-col relative ${isRegisterPage || isLandingPage ? 'bg-ink' : 'bg-linen'}`}>
      <main className={`flex-1 w-full ${isFullBleedPage ? '' : 'max-w-7xl mx-auto pb-24 lg:pb-0'}`}>
        <Outlet />
      </main>

      {!isFullBleedPage && <FloatingTicketBar />}
    </div>
  );
};
