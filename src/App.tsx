import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Navbar, Footer } from './components/Navbar.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { CheetahAiWidget } from './components/CheetahAiWidget.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { GamesPage, GameDetailPage } from './pages/GamesPage.tsx';
import { ShoppingPage } from './pages/ShoppingPage.tsx';
import { WalletPage } from './pages/WalletPage.tsx';
import { OrdersPage } from './pages/OrdersPage.tsx';
import { PromotionsPage } from './pages/PromotionsPage.tsx';
import { SupportPage } from './pages/SupportPage.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { AdminDashboard } from './pages/AdminDashboard.tsx';

const ToastStack: React.FC = () => {
  const { toasts } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-lg border text-xs shadow-xl backdrop-blur-md ${
            toast.type === 'success'
              ? 'bg-[#0A1628]/95 border-emerald-500/40 text-emerald-100'
              : toast.type === 'error'
              ? 'bg-[#0A1628]/95 border-red-500/40 text-red-100'
              : 'bg-[#0A1628]/95 border-[#FFD13E]/40 text-slate-100'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#FFD13E] shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{toast.message}</span>
        </div>
      ))}
    </div>
  );
};

const MainShell: React.FC = () => {
  const { page } = useApp();

  const renderPage = () => {
    switch (page) {
      case 'home':
        return <HomePage />;
      case 'games':
        return <GamesPage />;
      case 'game-detail':
        return <GameDetailPage />;
      case 'shopping':
        return <ShoppingPage />;
      case 'wallet':
        return <WalletPage />;
      case 'orders':
        return <OrdersPage />;
      case 'promotions':
        return <PromotionsPage />;
      case 'support':
        return <SupportPage />;
      case 'account':
        return <AccountPage />;
      case 'admin':
        return <AdminDashboard />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#090805] text-[#F8FAFC]">
      <Navbar />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <AuthModal />
      <CheckoutModal />
      <CheetahAiWidget />
      <ToastStack />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <MainShell />
      </AppProvider>
    </ErrorBoundary>
  );
}
