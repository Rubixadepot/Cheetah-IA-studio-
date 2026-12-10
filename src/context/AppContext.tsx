import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth, testFirestoreConnection } from '../lib/firebase.ts';
import {
  ensureUserAccount,
  fetchPublicCatalog,
  fetchCustomerWalletData,
  fetchCustomerOrders,
  fetchCustomerNotifications,
  seedOfficialCatalogIfEmpty,
  updateUserProfileData,
} from '../services/firestoreService.ts';
import { DEFAULT_PUBLIC_SETTINGS, OFFICIAL_GAMES, OFFICIAL_PRODUCTS } from '../data/officialCatalog.ts';
import { TRANSLATIONS, type TranslationKey } from '../i18n/translations.ts';
import type {
  AppPage,
  Game,
  Language,
  NotificationRecord,
  OrderRecord,
  Product,
  Promotion,
  PublicSettings,
  UserProfile,
  UserRecord,
  WalletAccount,
  WalletTransaction,
  DepositRecord,
} from '../types/index.ts';

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  // Navigation
  page: AppPage;
  selectedGameSlug: string | null;
  navigate: (page: AppPage, gameSlug?: string | null) => void;

  // Language
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey) => string;

  // Auth & User
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  userRecord: UserRecord | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  logout: () => Promise<void>;

  // Catalog
  catalogLoading: boolean;
  catalogSeeded: boolean;
  games: Game[];
  products: Product[];
  promotions: Promotion[];
  settings: PublicSettings;
  refreshCatalog: () => Promise<void>;

  // Customer Data
  wallet: WalletAccount;
  transactions: WalletTransaction[];
  deposits: DepositRecord[];
  orders: OrderRecord[];
  notifications: NotificationRecord[];
  refreshCustomerData: () => Promise<void>;

  // Checkout Modal
  checkoutProduct: Product | null;
  openCheckout: (product: Product) => void;
  closeCheckout: () => void;

  // Toasts
  toasts: ToastItem[];
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_STORAGE_KEY = 'cheetah_xpress_lang';

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'ht' || saved === 'fr' || saved === 'en' || saved === 'es') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'ht'; // Haitian Creole DEFAULT on first visit
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [page, setPage] = useState<AppPage>('home');
  const [selectedGameSlug, setSelectedGameSlug] = useState<string | null>(null);
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userRecord, setUserRecord] = useState<UserRecord | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogSeeded, setCatalogSeeded] = useState(false);
  const [games, setGames] = useState<Game[]>(OFFICIAL_GAMES);
  const [products, setProducts] = useState<Product[]>(OFFICIAL_PRODUCTS);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_PUBLIC_SETTINGS);

  const [wallet, setWallet] = useState<WalletAccount>({ userId: '', balanceHtg: 0, currency: 'HTG' });
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const [checkoutProduct, setCheckoutProduct] = useState<Product | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const seedAttemptedRef = useRef(false);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => TRANSLATIONS[language][key] || TRANSLATIONS.ht[key] || key,
    [language]
  );

  const setLanguage = useCallback(
    (lang: Language) => {
      setLanguageState(lang);
      document.documentElement.lang = lang;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, lang);
      } catch {
        // ignore
      }
      if (firebaseUser) {
        updateUserProfileData(firebaseUser.uid, { preferredLanguage: lang }).catch(() => {});
        setProfile((prev) => (prev ? { ...prev, preferredLanguage: lang } : prev));
      }
    },
    [firebaseUser]
  );

  const navigate = useCallback((nextPage: AppPage, gameSlug?: string | null) => {
    setPage(nextPage);
    if (gameSlug !== undefined) setSelectedGameSlug(gameSlug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const data = await fetchPublicCatalog();
      setGames(data.games);
      setProducts(data.products);
      setPromotions(data.promotions);
      setSettings(data.settings);
      setCatalogSeeded(data.isSeeded);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshCustomerData = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    try {
      const [walletData, customerOrders, customerNotifs] = await Promise.all([
        fetchCustomerWalletData(uid),
        fetchCustomerOrders(uid),
        fetchCustomerNotifications(uid),
      ]);
      setWallet(walletData.wallet);
      setTransactions(walletData.transactions);
      setDeposits(walletData.deposits);
      setOrders(customerOrders);
      setNotifications(customerNotifs);
    } catch (err) {
      console.error('Failed to refresh customer data:', err);
    }
  }, []);

  // Boot connection check & initial catalog load
  useEffect(() => {
    document.documentElement.lang = language;
    testFirestoreConnection();
    refreshCatalog();
  }, [refreshCatalog]);

  // Firebase Auth Subscription
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserRecord(null);
        setProfile(null);
        setIsAdmin(false);
        setWallet({ userId: '', balanceHtg: 0, currency: 'HTG' });
        setTransactions([]);
        setDeposits([]);
        setOrders([]);
        setNotifications([]);
        setAuthReady(true);
        return;
      }

      try {
        const boot = await ensureUserAccount({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName,
          photoURL: fbUser.photoURL,
          emailVerified: fbUser.emailVerified,
          preferredLanguage: language,
        });

        setUserRecord(boot.user);
        setProfile(boot.profile);
        setWallet(boot.wallet);
        setIsAdmin(boot.isAdmin);

        if (boot.profile.preferredLanguage && boot.profile.preferredLanguage !== language) {
          setLanguageState(boot.profile.preferredLanguage);
          try {
            localStorage.setItem(LANG_STORAGE_KEY, boot.profile.preferredLanguage);
          } catch {
            // ignore
          }
        }

        // Seed official 7 games + 56 products into Firestore once automatically when admin signs in
        if (boot.isAdmin && !seedAttemptedRef.current) {
          seedAttemptedRef.current = true;
          const res = await seedOfficialCatalogIfEmpty();
          if (res.seeded) {
            await refreshCatalog();
          }
        }

        await refreshCustomerData();
      } catch (err) {
        console.error('Account sync error:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [refreshCatalog, refreshCustomerData]);

  const logout = useCallback(async () => {
    await firebaseSignOut(auth);
    if (page === 'admin') setPage('home');
    showToast(t('sign_out'), 'info');
  }, [page, showToast, t]);

  const openCheckout = useCallback(
    (product: Product) => {
      if (!firebaseUser) {
        setAuthModalOpen(true);
        showToast(t('sign_in_required'), 'info');
        return;
      }
      if (userRecord?.status === 'suspended') {
        showToast(t('account_suspended_msg'), 'error');
        return;
      }
      setCheckoutProduct(product);
    },
    [firebaseUser, userRecord, showToast, t]
  );

  const closeCheckout = useCallback(() => setCheckoutProduct(null), []);

  return (
    <AppContext.Provider
      value={{
        page,
        selectedGameSlug,
        navigate,
        language,
        setLanguage,
        t,
        authReady,
        firebaseUser,
        userRecord,
        profile,
        isAdmin,
        authModalOpen,
        setAuthModalOpen,
        logout,
        catalogLoading,
        catalogSeeded,
        games,
        products,
        promotions,
        settings,
        refreshCatalog,
        wallet,
        transactions,
        deposits,
        orders,
        notifications,
        refreshCustomerData,
        checkoutProduct,
        openCheckout,
        closeCheckout,
        toasts,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
