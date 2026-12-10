import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  limit,
  runTransaction,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import {
  OFFICIAL_BRAND,
  OFFICIAL_CATEGORIES,
  OFFICIAL_GAMES,
  OFFICIAL_PRODUCTS,
  DEFAULT_PUBLIC_SETTINGS,
} from '../data/officialCatalog.ts';
import type {
  UserRecord,
  UserProfile,
  WalletAccount,
  WalletTransaction,
  DepositRecord,
  OrderRecord,
  Product,
  Game,
  Promotion,
  NotificationRecord,
  NotificationLogRecord,
  SupportConversation,
  SupportMessage,
  AiConversationRecord,
  AuditLogRecord,
  PublicSettings,
  AdminAiSettings,
  Language,
  PaymentMethod,
  OrderStatus,
} from '../types/index.ts';

function genId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateReference(prefix: 'CX' | 'DEP'): string {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}-${year}-${rand}`;
}

export async function getAuthTokenHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

// ------------------------------------------------------------
// Account & Profile Bootstrap (Never fails on missing docs)
// ------------------------------------------------------------
export async function ensureUserAccount(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  photoURL?: string | null;
  emailVerified: boolean;
  preferredLanguage?: Language;
}): Promise<{ user: UserRecord; profile: UserProfile; wallet: WalletAccount; isAdmin: boolean }> {
  const { uid, email, displayName, photoURL, emailVerified, preferredLanguage = 'ht' } = params;
  const isOwner = email.toLowerCase() === OFFICIAL_BRAND.ownerAdminEmail.toLowerCase() && emailVerified;

  try {
    const userRef = doc(db, 'users', uid);
    const profileRef = doc(db, 'user_profiles', uid);
    const walletRef = doc(db, 'wallet_accounts', uid);
    const adminRef = doc(db, 'admins', uid);

    const [userSnap, profileSnap, walletSnap, adminSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(profileRef),
      getDoc(walletRef),
      getDoc(adminRef).catch(() => null),
    ]);

    let userRecord: UserRecord;
    if (!userSnap.exists()) {
      const role = isOwner ? 'super_admin' : 'customer';
      await setDoc(userRef, {
        uid,
        email,
        role,
        status: 'active',
        emailVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      userRecord = { uid, email, role, status: 'active', emailVerified };
      // Notify admin on new registration (best-effort)
      notifyBackendEvent('new_registration', { email, name: displayName || email.split('@')[0] });
    } else {
      userRecord = userSnap.data() as UserRecord;
      if (userRecord.emailVerified !== emailVerified) {
        await updateDoc(userRef, { emailVerified, updatedAt: serverTimestamp() });
        userRecord.emailVerified = emailVerified;
      }
    }

    let profile: UserProfile;
    if (!profileSnap.exists()) {
      const fullName = (displayName || email.split('@')[0] || 'Customer').slice(0, 120);
      await setDoc(profileRef, {
        uid,
        fullName,
        email,
        phone: '',
        photoUrl: photoURL || '',
        preferredLanguage,
        notifyEmail: true,
        notifyOrders: true,
        notifyPromotions: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      profile = {
        uid,
        fullName,
        email,
        phone: '',
        photoUrl: photoURL || '',
        preferredLanguage,
        notifyEmail: true,
        notifyOrders: true,
        notifyPromotions: true,
      };
    } else {
      profile = profileSnap.data() as UserProfile;
    }

    let wallet: WalletAccount;
    if (!walletSnap.exists()) {
      await setDoc(walletRef, {
        userId: uid,
        balanceHtg: 0,
        currency: 'HTG',
        updatedAt: serverTimestamp(),
      });
      wallet = { userId: uid, balanceHtg: 0, currency: 'HTG' };
    } else {
      wallet = walletSnap.data() as WalletAccount;
    }

    const isAdmin = isOwner || Boolean(adminSnap && adminSnap.exists());

    // Ensure owner has an explicit admins/{uid} grant doc and seeded catalog
    if (isOwner && (!adminSnap || !adminSnap.exists())) {
      await setDoc(adminRef, {
        uid,
        email,
        role: 'super_admin',
        grantedBy: uid,
        createdAt: serverTimestamp(),
      });
    }

    return { user: userRecord, profile, wallet, isAdmin };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfileData(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'photoUrl' | 'preferredLanguage' | 'notifyEmail' | 'notifyOrders' | 'notifyPromotions'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_profiles', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${uid}`);
  }
}

// ------------------------------------------------------------
// Official Catalog Seeding (Idempotent, Admin-triggered once)
// ------------------------------------------------------------
export async function seedOfficialCatalogIfEmpty(): Promise<{ seeded: boolean; count: number }> {
  try {
    const existingGames = await getDocs(query(collection(db, 'games'), limit(1)));
    const existingProducts = await getDocs(query(collection(db, 'products'), limit(1)));
    if (!existingGames.empty && !existingProducts.empty) {
      return { seeded: false, count: 0 };
    }

    const batch = writeBatch(db);

    for (const cat of OFFICIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        slug: cat.slug,
        type: cat.type,
        name: cat.name,
        description: cat.description || '',
        sortOrder: cat.sortOrder,
        isActive: cat.isActive,
        updatedAt: serverTimestamp(),
      });
    }

    for (const game of OFFICIAL_GAMES) {
      batch.set(doc(db, 'games', game.id), {
        slug: game.slug,
        name: game.name,
        currencyLabel: game.currencyLabel,
        tagline: game.tagline || '',
        artworkUrl: game.artworkUrl || '',
        accentStyle: game.accentStyle || '',
        requiresServer: game.requiresServer,
        uidLabel: game.uidLabel,
        uidPlaceholder: game.uidPlaceholder || '',
        serverLabel: game.serverLabel || '',
        sortOrder: game.sortOrder,
        isActive: game.isActive,
        updatedAt: serverTimestamp(),
      });
    }

    for (const prod of OFFICIAL_PRODUCTS) {
      batch.set(doc(db, 'products', prod.id), {
        gameId: prod.gameId || '',
        categoryId: prod.categoryId,
        productType: prod.productType,
        name: prod.name,
        description: prod.description || '',
        priceHtg: prod.priceHtg,
        imageUrl: prod.imageUrl || '',
        availabilityStatus: prod.availabilityStatus,
        isFeatured: Boolean(prod.isFeatured),
        isActive: prod.isActive,
        sortOrder: prod.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }

    // Roles
    batch.set(doc(db, 'roles', 'customer'), {
      code: 'customer',
      label: 'Customer',
      description: 'Standard CHEETAH XPRESS customer account.',
    });
    batch.set(doc(db, 'roles', 'admin'), {
      code: 'admin',
      label: 'Administrator',
      description: 'Operations administrator managing orders, deposits, products, and support.',
    });
    batch.set(doc(db, 'roles', 'super_admin'), {
      code: 'super_admin',
      label: 'Super Administrator',
      description: 'Full platform control including roles, security, and settings.',
    });

    // Public settings
    batch.set(doc(db, 'application_settings', 'public_config'), {
      ...DEFAULT_PUBLIC_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    // AI instructions default
    batch.set(doc(db, 'application_settings', 'ai_config'), {
      scope: 'admin',
      aiSystemInstructions:
        'You are Cheetah AI — Assistant officiel de Cheetah Xpress (VITÈS & KONFYANS). Be warm, clear, concise, and helpful. Always reply in the exact language of the customer’s latest message (Haitian Creole, French, English, or Spanish). Never invent product prices, wallet balances, or order statuses.',
      aiKnowledgeBase:
        'Official payment recipient: John Rubens. NatCash: +509 3551-4145. MonCash: +509 4490-3997. Official WhatsApp support: +509 3551-4145. Wallet deposits require proof upload and admin verification before balance is credited. Pending unpaid orders expire after 10 minutes.',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { seeded: true, count: OFFICIAL_PRODUCTS.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

// ------------------------------------------------------------
// Public Catalog Reads (Live Firestore with safe first-load fallback)
// ------------------------------------------------------------
export async function fetchPublicCatalog(): Promise<{
  games: Game[];
  products: Product[];
  promotions: Promotion[];
  settings: PublicSettings;
  isSeeded: boolean;
}> {
  try {
    const [gamesSnap, productsSnap, promosSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'games'), orderBy('sortOrder', 'asc'), limit(50))),
      getDocs(query(collection(db, 'products'), orderBy('sortOrder', 'asc'), limit(300))),
      getDocs(query(collection(db, 'promotions'), limit(50))),
      getDoc(doc(db, 'application_settings', 'public_config')).catch(() => null),
    ]);

    const isSeeded = !gamesSnap.empty && !productsSnap.empty;

    const games: Game[] = gamesSnap.empty
      ? OFFICIAL_GAMES
      : gamesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Game, 'id'>) }));

    const products: Product[] = productsSnap.empty
      ? OFFICIAL_PRODUCTS
      : productsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));

    const promotions: Promotion[] = promosSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Promotion, 'id'>),
    }));

    const settings: PublicSettings =
      settingsSnap && settingsSnap.exists()
        ? (settingsSnap.data() as PublicSettings)
        : DEFAULT_PUBLIC_SETTINGS;

    return { games, products, promotions, settings, isSeeded };
  } catch (error) {
    console.warn('Falling back to official catalog read:', error);
    return {
      games: OFFICIAL_GAMES,
      products: OFFICIAL_PRODUCTS,
      promotions: [],
      settings: DEFAULT_PUBLIC_SETTINGS,
      isSeeded: false,
    };
  }
}

// ------------------------------------------------------------
// Customer Wallet & Deposits
// ------------------------------------------------------------
export async function fetchCustomerWalletData(uid: string): Promise<{
  wallet: WalletAccount;
  transactions: WalletTransaction[];
  deposits: DepositRecord[];
}> {
  try {
    const [walletSnap, txSnap, depSnap] = await Promise.all([
      getDoc(doc(db, 'wallet_accounts', uid)),
      getDocs(query(collection(db, 'wallet_transactions'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'deposits'), where('userId', '==', uid), limit(100))),
    ]);

    const wallet: WalletAccount = walletSnap.exists()
      ? (walletSnap.data() as WalletAccount)
      : { userId: uid, balanceHtg: 0, currency: 'HTG' };

    const transactions = txSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<WalletTransaction, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

    const deposits = depSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DepositRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

    return { wallet, transactions, deposits };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wallet_accounts');
  }
}

export async function submitDepositRequest(params: {
  userId: string;
  customerName: string;
  customerEmail: string;
  method: 'natcash' | 'moncash' | 'kobara';
  amountHtg: number;
  txReference: string;
  proofUrl: string;
  language: Language;
}): Promise<DepositRecord> {
  const depositId = genId('dep');
  const reference = generateReference('DEP');
  const amount = Math.round(params.amountHtg);

  try {
    const payload = {
      reference,
      userId: params.userId,
      customerName: params.customerName.slice(0, 120),
      customerEmail: params.customerEmail.slice(0, 200),
      method: params.method,
      amountHtg: amount,
      txReference: params.txReference.trim().slice(0, 120),
      proofUrl: params.proofUrl.slice(0, 500),
      status: 'pending' as const,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'deposits', depositId), payload);

    // Create customer in-app notification + admin notification
    await Promise.all([
      setDoc(doc(db, 'notifications', genId('notif')), {
        userId: params.userId,
        audience: 'customer',
        type: 'deposit_submitted',
        title: `Deposit ${reference} submitted`,
        body: `Your ${params.method.toUpperCase()} deposit of ${amount.toLocaleString()} HTG is pending admin verification.`,
        linkRef: reference,
        isRead: false,
        createdAt: serverTimestamp(),
      }),
      setDoc(doc(db, 'notifications', genId('notif')), {
        userId: params.userId,
        audience: 'admin',
        type: 'new_deposit',
        title: `New Deposit Request: ${amount.toLocaleString()} HTG`,
        body: `${params.customerName} submitted ${params.method.toUpperCase()} ref ${params.txReference} (${reference}).`,
        linkRef: depositId,
        isRead: false,
        createdAt: serverTimestamp(),
      }),
    ]);

    // Trigger backend email + Telegram admin alert
    await triggerServerNotifications({
      eventType: 'deposit_submitted',
      language: params.language,
      customerEmail: params.customerEmail,
      customerName: params.customerName,
      reference,
      amountHtg: amount,
      method: params.method.toUpperCase(),
      status: 'pending',
    });

    return { id: depositId, ...payload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `deposits/${depositId}`);
  }
}

// ------------------------------------------------------------
// Atomic Order Checkout (Server-Validated Rules + Atomic Wallet Deduction)
// ------------------------------------------------------------
export async function placeOrderAtomic(params: {
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  product: Product;
  game?: Game | null;
  quantity: number;
  playerUid?: string;
  playerServer?: string;
  deliveryAddress?: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  proofUrl?: string;
  promotion?: Promotion | null;
  language: Language;
}): Promise<OrderRecord> {
  const orderId = genId('ord');
  const reference = generateReference('CX');
  const qty = Math.max(1, Math.min(20, Math.round(params.quantity)));

  try {
    // Ensure product doc exists in Firestore (verify live price)
    const prodSnap = await getDoc(doc(db, 'products', params.product.id));
    if (!prodSnap.exists()) {
      throw new Error('CATALOG_NOT_SEEDED');
    }
    const liveProduct = prodSnap.data() as Product;
    if (liveProduct.availabilityStatus !== 'available' || !liveProduct.isActive) {
      throw new Error('PRODUCT_UNAVAILABLE');
    }

    const subtotalHtg = liveProduct.priceHtg * qty;
    let discountHtg = 0;
    let appliedPromoId: string | undefined;
    let appliedPromoCode: string | undefined;

    if (params.promotion && params.promotion.isActive) {
      if (params.promotion.discountType === 'fixed_htg') {
        discountHtg = Math.min(subtotalHtg - 1, params.promotion.discountValue);
      } else {
        discountHtg = Math.min(
          subtotalHtg - 1,
          Math.floor((subtotalHtg * params.promotion.discountValue) / 100)
        );
      }
      appliedPromoId = params.promotion.id;
      appliedPromoCode = params.promotion.code || params.promotion.title.slice(0, 40);
    }

    const totalHtg = subtotalHtg - discountHtg;
    const isWallet = params.paymentMethod === 'wallet';
    const hasManualProof = Boolean(params.paymentReference && params.paymentReference.trim().length >= 2);
    const initialStatus: OrderStatus = isWallet
      ? 'processing'
      : hasManualProof
      ? 'payment_verification'
      : 'awaiting_payment';

    const expiresAtMs = isWallet ? 0 : Date.now() + 10 * 60 * 1000;

    const orderPayload: Record<string, any> = {
      reference,
      userId: params.userId,
      customerName: params.customerName.slice(0, 120),
      customerEmail: params.customerEmail.slice(0, 200),
      customerPhone: params.customerPhone.slice(0, 40),
      orderKind: liveProduct.productType,
      gameId: liveProduct.gameId || '',
      gameName: params.game?.name || '',
      productId: params.product.id,
      productName: liveProduct.name.slice(0, 160),
      quantity: qty,
      playerUid: (params.playerUid || '').trim().slice(0, 120),
      playerServer: (params.playerServer || '').trim().slice(0, 80),
      deliveryAddress: (params.deliveryAddress || '').trim().slice(0, 300),
      paymentMethod: params.paymentMethod,
      paymentReference: (params.paymentReference || '').trim().slice(0, 120),
      proofUrl: (params.proofUrl || '').slice(0, 500),
      subtotalHtg,
      discountHtg,
      totalHtg,
      status: initialStatus,
      expiresAtMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (appliedPromoId) orderPayload.promoId = appliedPromoId;
    if (appliedPromoCode) orderPayload.promoCode = appliedPromoCode;

    if (isWallet) {
      // Atomic Firestore Transaction: verify balance >= totalHtg, deduct wallet, create order, ledger tx, order_item & payment_tx
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'wallet_accounts', params.userId);
        const walletSnap = await tx.get(walletRef);
        const currentBalance = walletSnap.exists()
          ? ((walletSnap.data() as WalletAccount).balanceHtg ?? 0)
          : 0;

        if (currentBalance < totalHtg) {
          throw new Error('INSUFFICIENT_WALLET_BALANCE');
        }

        const newBalance = currentBalance - totalHtg;

        tx.set(doc(db, 'orders', orderId), orderPayload);
        tx.update(walletRef, {
          balanceHtg: newBalance,
          lastOrderId: orderId,
          updatedAt: serverTimestamp(),
        });
        tx.set(doc(db, 'wallet_transactions', genId('wtx')), {
          userId: params.userId,
          type: 'order_payment',
          amountHtg: totalHtg,
          balanceBefore: currentBalance,
          balanceAfter: newBalance,
          reference,
          relatedOrderId: orderId,
          note: `${params.game?.name ? `${params.game.name} — ` : ''}${liveProduct.name} x${qty}`,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'order_items', genId('oi')), {
          orderId,
          userId: params.userId,
          productId: params.product.id,
          productName: liveProduct.name,
          unitPriceHtg: liveProduct.priceHtg,
          quantity: qty,
          lineTotalHtg: subtotalHtg,
          createdAt: serverTimestamp(),
        });
        tx.set(doc(db, 'payment_transactions', genId('ptx')), {
          userId: params.userId,
          orderId,
          provider: 'wallet',
          reference,
          amountHtg: totalHtg,
          currency: 'HTG',
          status: 'completed',
          createdAt: serverTimestamp(),
        });
      });
    } else {
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);
      batch.set(doc(db, 'order_items', genId('oi')), {
        orderId,
        userId: params.userId,
        productId: params.product.id,
        productName: liveProduct.name,
        unitPriceHtg: liveProduct.priceHtg,
        quantity: qty,
        lineTotalHtg: subtotalHtg,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'payment_transactions', genId('ptx')), {
        userId: params.userId,
        orderId,
        provider: params.paymentMethod,
        reference,
        amountHtg: totalHtg,
        currency: 'HTG',
        status: params.paymentMethod === 'kobara' ? 'unconfigured' : 'pending',
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    }

    // Notifications (customer + admin)
    await Promise.all([
      setDoc(doc(db, 'notifications', genId('notif')), {
        userId: params.userId,
        audience: 'customer',
        type: 'order_created',
        title: `Order ${reference} created`,
        body: `${liveProduct.name} (${totalHtg.toLocaleString()} HTG) — Status: ${initialStatus}`,
        linkRef: reference,
        isRead: false,
        createdAt: serverTimestamp(),
      }),
      setDoc(doc(db, 'notifications', genId('notif')), {
        userId: params.userId,
        audience: 'admin',
        type: 'new_order',
        title: `New Order ${reference} (${totalHtg.toLocaleString()} HTG)`,
        body: `${params.customerName} ordered ${liveProduct.name} via ${params.paymentMethod.toUpperCase()}.`,
        linkRef: orderId,
        isRead: false,
        createdAt: serverTimestamp(),
      }),
    ]);

    await triggerServerNotifications({
      eventType: 'order_created',
      language: params.language,
      customerEmail: params.customerEmail,
      customerName: params.customerName,
      reference,
      productName: `${params.game?.name ? `${params.game.name} — ` : ''}${liveProduct.name}`,
      amountHtg: totalHtg,
      status: initialStatus,
    });

    return { id: orderId, ...(orderPayload as Omit<OrderRecord, 'id'>) };
  } catch (error) {
    if (
      error instanceof Error &&
      ['INSUFFICIENT_WALLET_BALANCE', 'CATALOG_NOT_SEEDED', 'PRODUCT_UNAVAILABLE'].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<OrderRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(100))
    );
    const now = Date.now();
    const list: OrderRecord[] = [];
    for (const d of snap.docs) {
      const order = { id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) };
      // Enforce 10-minute expiration on awaiting_payment orders
      if (
        (order.status === 'awaiting_payment' || order.status === 'pending') &&
        order.expiresAtMs &&
        order.expiresAtMs > 0 &&
        now > order.expiresAtMs
      ) {
        try {
          await updateDoc(doc(db, 'orders', d.id), {
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          order.status = 'cancelled';
        } catch {
          // ignore race
        }
      }
      list.push(order);
    }
    return list.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function cancelOwnPendingOrder(orderId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function submitOrderManualProof(
  orderId: string,
  paymentReference: string,
  proofUrl: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentReference: paymentReference.trim().slice(0, 120),
      proofUrl: proofUrl.slice(0, 500),
      status: 'payment_verification',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

// ------------------------------------------------------------
// Notifications & Support (Customer)
// ------------------------------------------------------------
export async function fetchCustomerNotifications(uid: string): Promise<NotificationRecord[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'notifications'),
        where('userId', '==', uid),
        where('audience', '==', 'customer'),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function createSupportTicket(params: {
  userId: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  orderReference?: string;
  message: string;
  language: Language;
  channel?: 'web' | 'ai_escalation';
}): Promise<SupportConversation> {
  const convId = genId('sup');
  const msgId = genId('msg');
  try {
    const convPayload = {
      userId: params.userId,
      customerName: params.customerName.slice(0, 120),
      customerEmail: params.customerEmail.slice(0, 200),
      subject: params.subject.trim().slice(0, 160),
      orderReference: (params.orderReference || '').trim().slice(0, 80),
      language: params.language,
      channel: params.channel || ('web' as const),
      status: params.channel === 'ai_escalation' ? ('escalated' as const) : ('open' as const),
      lastMessagePreview: params.message.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'support_conversations', convId), convPayload);
    batch.set(doc(db, 'support_conversations', convId, 'messages', msgId), {
      conversationId: convId,
      senderId: params.userId,
      senderRole: 'customer',
      senderName: params.customerName.slice(0, 120),
      body: params.message.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'notifications', genId('notif')), {
      userId: params.userId,
      audience: 'admin',
      type: 'support_ticket',
      title: `Support Request: ${params.subject.slice(0, 80)}`,
      body: `${params.customerName}: ${params.message.slice(0, 180)}`,
      linkRef: convId,
      isRead: false,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    notifyBackendEvent('support_escalation', {
      customerName: params.customerName,
      subject: params.subject,
      reference: params.orderReference || convId,
    });

    return { id: convId, ...convPayload };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_conversations/${convId}`);
  }
}

export async function fetchCustomerTickets(uid: string): Promise<SupportConversation[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'support_conversations'), where('userId', '==', uid), limit(50))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportConversation, 'id'>) }))
      .sort((a, b) => (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'support_conversations');
  }
}

export async function fetchSupportMessages(convId: string): Promise<SupportMessage[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'support_conversations', convId, 'messages'), limit(100))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SupportMessage, 'id'>) }))
      .sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `support_conversations/${convId}/messages`);
  }
}

export async function sendSupportMessage(params: {
  convId: string;
  senderId: string;
  senderRole: 'customer' | 'admin';
  senderName: string;
  body: string;
}): Promise<void> {
  const msgId = genId('msg');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'support_conversations', params.convId, 'messages', msgId), {
      conversationId: params.convId,
      senderId: params.senderId,
      senderRole: params.senderRole,
      senderName: params.senderName.slice(0, 120),
      body: params.body.trim().slice(0, 2000),
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'support_conversations', params.convId), {
      lastMessagePreview: params.body.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `support_conversations/${params.convId}/messages`);
  }
}

export async function logAiConversation(params: {
  userId: string;
  sessionId: string;
  language: Language;
  userMessage: string;
  assistantReply: string;
  escalated: boolean;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'ai_conversations', genId('ai')), {
      userId: params.userId,
      sessionId: params.sessionId.slice(0, 128),
      language: params.language,
      userMessage: params.userMessage.slice(0, 1500),
      assistantReply: params.assistantReply.slice(0, 4000),
      escalated: params.escalated,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('AI conversation log skipped:', error);
  }
}

// ------------------------------------------------------------
// Admin Panel Data & Atomic Financial Operations
// ------------------------------------------------------------
export async function recordAuditLog(params: {
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): Promise<void> {
  const admin = auth.currentUser;
  if (!admin) return;
  try {
    await setDoc(doc(db, 'audit_logs', genId('aud')), {
      adminUid: admin.uid,
      adminEmail: admin.email || 'admin',
      action: params.action.slice(0, 100),
      entityType: params.entityType.slice(0, 80),
      entityId: params.entityId.slice(0, 128),
      summary: params.summary.slice(0, 600),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log write failed:', error);
  }
}

export async function fetchAdminDashboardBundle(): Promise<{
  orders: OrderRecord[];
  deposits: DepositRecord[];
  users: (UserRecord & { profile?: UserProfile; wallet?: WalletAccount })[];
  notifications: NotificationRecord[];
  notificationLogs: NotificationLogRecord[];
  supportTickets: SupportConversation[];
  aiLogs: AiConversationRecord[];
  auditLogs: AuditLogRecord[];
  aiSettings: AdminAiSettings | null;
}> {
  try {
    const [
      ordersSnap,
      depositsSnap,
      usersSnap,
      profilesSnap,
      walletsSnap,
      notifsSnap,
      notifLogsSnap,
      ticketsSnap,
      aiSnap,
      auditSnap,
      aiSetSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'orders'), limit(200))),
      getDocs(query(collection(db, 'deposits'), limit(200))),
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'user_profiles'), limit(200))),
      getDocs(query(collection(db, 'wallet_accounts'), limit(200))),
      getDocs(query(collection(db, 'notifications'), where('audience', '==', 'admin'), limit(100))),
      getDocs(query(collection(db, 'notification_logs'), limit(100))),
      getDocs(query(collection(db, 'support_conversations'), limit(100))),
      getDocs(query(collection(db, 'ai_conversations'), limit(100))),
      getDocs(query(collection(db, 'audit_logs'), limit(150))),
      getDoc(doc(db, 'application_settings', 'ai_config')).catch(() => null),
    ]);

    const profileMap = new Map<string, UserProfile>();
    profilesSnap.docs.forEach((d) => profileMap.set(d.id, d.data() as UserProfile));
    const walletMap = new Map<string, WalletAccount>();
    walletsSnap.docs.forEach((d) => walletMap.set(d.id, d.data() as WalletAccount));

    const sortByCreatedDesc = <T extends { createdAt?: any }>(arr: T[]) =>
      arr.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

    return {
      orders: sortByCreatedDesc(
        ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
      ),
      deposits: sortByCreatedDesc(
        depositsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DepositRecord, 'id'>) }))
      ),
      users: sortByCreatedDesc(
        usersSnap.docs.map((d) => {
          const u = d.data() as UserRecord;
          return { ...u, profile: profileMap.get(d.id), wallet: walletMap.get(d.id) };
        })
      ),
      notifications: sortByCreatedDesc(
        notifsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationRecord, 'id'>) }))
      ),
      notificationLogs: sortByCreatedDesc(
        notifLogsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationLogRecord, 'id'>),
        }))
      ),
      supportTickets: sortByCreatedDesc(
        ticketsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SupportConversation, 'id'>),
        }))
      ),
      aiLogs: sortByCreatedDesc(
        aiSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AiConversationRecord, 'id'>) }))
      ),
      auditLogs: sortByCreatedDesc(
        auditSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLogRecord, 'id'>) }))
      ),
      aiSettings: aiSetSnap && aiSetSnap.exists() ? (aiSetSnap.data() as AdminAiSettings) : null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminApproveDepositAtomic(deposit: DepositRecord): Promise<void> {
  const admin = auth.currentUser;
  if (!admin) throw new Error('Unauthorized');

  try {
    await runTransaction(db, async (tx) => {
      const depRef = doc(db, 'deposits', deposit.id);
      const walletRef = doc(db, 'wallet_accounts', deposit.userId);

      const [depSnap, walletSnap] = await Promise.all([tx.get(depRef), tx.get(walletRef)]);
      if (!depSnap.exists()) throw new Error('Deposit not found');
      const liveDep = depSnap.data() as DepositRecord;
      if (liveDep.status !== 'pending') {
        throw new Error('DEPOSIT_ALREADY_PROCESSED');
      }

      const beforeBal = walletSnap.exists()
        ? ((walletSnap.data() as WalletAccount).balanceHtg ?? 0)
        : 0;
      const afterBal = beforeBal + liveDep.amountHtg;

      tx.update(depRef, {
        status: 'approved',
        reviewedBy: admin.uid,
        updatedAt: serverTimestamp(),
      });

      if (walletSnap.exists()) {
        tx.update(walletRef, {
          balanceHtg: afterBal,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(walletRef, {
          userId: deposit.userId,
          balanceHtg: afterBal,
          currency: 'HTG',
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(doc(db, 'wallet_transactions', genId('wtx')), {
        userId: deposit.userId,
        type: 'deposit',
        amountHtg: liveDep.amountHtg,
        balanceBefore: beforeBal,
        balanceAfter: afterBal,
        reference: liveDep.reference,
        relatedDepositId: deposit.id,
        note: `Approved ${liveDep.method.toUpperCase()} (${liveDep.txReference})`,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notifications', genId('notif')), {
        userId: deposit.userId,
        audience: 'customer',
        type: 'deposit_approved',
        title: `Deposit ${liveDep.reference} Approved`,
        body: `${liveDep.amountHtg.toLocaleString()} HTG has been credited to your CHEETAH XPRESS wallet.`,
        linkRef: liveDep.reference,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    });

    await recordAuditLog({
      action: 'DEPOSIT_APPROVED',
      entityType: 'deposit',
      entityId: deposit.id,
      summary: `Approved ${deposit.amountHtg} HTG (${deposit.method}) for ${deposit.customerEmail || deposit.userId} [${deposit.reference}]`,
    });

    await triggerServerNotifications({
      eventType: 'deposit_approved',
      language: 'ht',
      customerEmail: deposit.customerEmail || '',
      customerName: deposit.customerName || 'Customer',
      reference: deposit.reference,
      amountHtg: deposit.amountHtg,
      status: 'approved',
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'DEPOSIT_ALREADY_PROCESSED') throw error;
    handleFirestoreError(error, OperationType.UPDATE, `deposits/${deposit.id}`);
  }
}

export async function adminRejectDeposit(deposit: DepositRecord, reason: string): Promise<void> {
  const admin = auth.currentUser;
  if (!admin) throw new Error('Unauthorized');

  try {
    await runTransaction(db, async (tx) => {
      const depRef = doc(db, 'deposits', deposit.id);
      const depSnap = await tx.get(depRef);
      if (!depSnap.exists()) throw new Error('Deposit not found');
      const liveDep = depSnap.data() as DepositRecord;
      if (liveDep.status !== 'pending') {
        throw new Error('DEPOSIT_ALREADY_PROCESSED');
      }

      tx.update(depRef, {
        status: 'rejected',
        rejectionReason: reason.trim().slice(0, 300),
        reviewedBy: admin.uid,
        updatedAt: serverTimestamp(),
      });

      tx.set(doc(db, 'notifications', genId('notif')), {
        userId: deposit.userId,
        audience: 'customer',
        type: 'deposit_rejected',
        title: `Deposit ${liveDep.reference} Rejected`,
        body: `Reason: ${reason.trim().slice(0, 200)}`,
        linkRef: liveDep.reference,
        isRead: false,
        createdAt: serverTimestamp(),
      });
    });

    await recordAuditLog({
      action: 'DEPOSIT_REJECTED',
      entityType: 'deposit',
      entityId: deposit.id,
      summary: `Rejected ${deposit.amountHtg} HTG deposit [${deposit.reference}]. Reason: ${reason}`,
    });

    await triggerServerNotifications({
      eventType: 'deposit_rejected',
      language: 'ht',
      customerEmail: deposit.customerEmail || '',
      customerName: deposit.customerName || 'Customer',
      reference: deposit.reference,
      amountHtg: deposit.amountHtg,
      status: 'rejected',
      reason,
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'DEPOSIT_ALREADY_PROCESSED') throw error;
    handleFirestoreError(error, OperationType.UPDATE, `deposits/${deposit.id}`);
  }
}

export async function adminUpdateOrderStatus(params: {
  order: OrderRecord;
  newStatus: OrderStatus;
  fulfillmentInfo?: string;
  deliveryStatus?: string;
  internalNotes?: string;
}): Promise<void> {
  const admin = auth.currentUser;
  if (!admin) throw new Error('Unauthorized');

  try {
    const orderRef = doc(db, 'orders', params.order.id);

    // If refunding an eligible order, atomically refund HTG into customer's wallet
    if (params.newStatus === 'refunded' && params.order.status !== 'refunded') {
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'wallet_accounts', params.order.userId);
        const walletSnap = await tx.get(walletRef);
        const beforeBal = walletSnap.exists()
          ? ((walletSnap.data() as WalletAccount).balanceHtg ?? 0)
          : 0;
        const afterBal = beforeBal + params.order.totalHtg;

        tx.update(orderRef, {
          status: 'refunded',
          fulfillmentInfo: (params.fulfillmentInfo ?? params.order.fulfillmentInfo ?? '').slice(0, 300),
          deliveryStatus: (params.deliveryStatus ?? params.order.deliveryStatus ?? '').slice(0, 80),
          updatedAt: serverTimestamp(),
        });

        if (walletSnap.exists()) {
          tx.update(walletRef, { balanceHtg: afterBal, updatedAt: serverTimestamp() });
        } else {
          tx.set(walletRef, {
            userId: params.order.userId,
            balanceHtg: afterBal,
            currency: 'HTG',
            updatedAt: serverTimestamp(),
          });
        }

        tx.set(doc(db, 'wallet_transactions', genId('wtx')), {
          userId: params.order.userId,
          type: 'refund',
          amountHtg: params.order.totalHtg,
          balanceBefore: beforeBal,
          balanceAfter: afterBal,
          reference: params.order.reference,
          relatedOrderId: params.order.id,
          note: `Refund for order ${params.order.reference}`,
          createdAt: serverTimestamp(),
        });
      });
    } else {
      await updateDoc(orderRef, {
        status: params.newStatus,
        fulfillmentInfo: (params.fulfillmentInfo ?? params.order.fulfillmentInfo ?? '').slice(0, 300),
        deliveryStatus: (params.deliveryStatus ?? params.order.deliveryStatus ?? '').slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    }

    // Store internal notes strictly in admin-only subcollection (never exposed to customers)
    if (params.internalNotes !== undefined) {
      await setDoc(doc(db, 'orders', params.order.id, 'admin_meta', 'notes'), {
        orderId: params.order.id,
        internalNotes: params.internalNotes.slice(0, 2000),
        updatedBy: admin.uid,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(doc(db, 'notifications', genId('notif')), {
      userId: params.order.userId,
      audience: 'customer',
      type: `order_${params.newStatus}`,
      title: `Order ${params.order.reference} — ${params.newStatus.toUpperCase()}`,
      body:
        params.fulfillmentInfo ||
        `Your order for ${params.order.productName} is now ${params.newStatus}.`,
      linkRef: params.order.reference,
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await recordAuditLog({
      action: 'ORDER_STATUS_UPDATED',
      entityType: 'order',
      entityId: params.order.id,
      summary: `Order ${params.order.reference} changed from ${params.order.status} to ${params.newStatus}`,
    });

    await triggerServerNotifications({
      eventType: `order_${params.newStatus}`,
      language: 'ht',
      customerEmail: params.order.customerEmail || '',
      customerName: params.order.customerName || 'Customer',
      reference: params.order.reference,
      productName: params.order.productName,
      amountHtg: params.order.totalHtg,
      status: params.newStatus,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${params.order.id}`);
  }
}

export async function adminFetchOrderInternalNotes(orderId: string): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'orders', orderId, 'admin_meta', 'notes'));
    return snap.exists() ? (snap.data().internalNotes as string) || '' : '';
  } catch {
    return '';
  }
}

export async function adminSaveProduct(product: Product, isNew: boolean): Promise<void> {
  try {
    const id = isNew ? genId('prod') : product.id;
    await setDoc(doc(db, 'products', id), {
      gameId: product.gameId || '',
      categoryId: product.categoryId,
      productType: product.productType,
      name: product.name.trim().slice(0, 160),
      description: (product.description || '').trim().slice(0, 800),
      priceHtg: Math.max(1, Math.round(product.priceHtg)),
      imageUrl: (product.imageUrl || '').trim().slice(0, 500),
      availabilityStatus: product.availabilityStatus,
      ...(product.productType === 'physical'
        ? {
            stockQuantity: Math.max(0, Math.round(product.stockQuantity ?? 0)),
            deliveryInfo: (product.deliveryInfo || '').trim().slice(0, 300),
          }
        : {}),
      isFeatured: Boolean(product.isFeatured),
      isActive: product.isActive,
      sortOrder: Math.round(product.sortOrder || 99),
      updatedAt: serverTimestamp(),
    });

    await recordAuditLog({
      action: isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
      entityType: 'product',
      entityId: id,
      summary: `${isNew ? 'Created' : 'Updated'} ${product.name} (${product.priceHtg} HTG, ${product.availabilityStatus})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function adminDeleteProduct(product: Product): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', product.id));
    await recordAuditLog({
      action: 'PRODUCT_DELETED',
      entityType: 'product',
      entityId: product.id,
      summary: `Deleted product ${product.name} (${product.priceHtg} HTG)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${product.id}`);
  }
}

export async function adminSaveGameArtwork(game: Game, artworkUrl: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'games', game.id), {
      artworkUrl: artworkUrl.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: 'GAME_UPDATED',
      entityType: 'game',
      entityId: game.id,
      summary: `Updated artwork for ${game.name}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `games/${game.id}`);
  }
}

export async function adminSavePromotion(promo: Omit<Promotion, 'id' | 'createdAt'>, existingId?: string): Promise<void> {
  const id = existingId || genId('promo');
  try {
    await setDoc(doc(db, 'promotions', id), {
      title: promo.title.trim().slice(0, 140),
      description: (promo.description || '').trim().slice(0, 500),
      code: (promo.code || '').trim().toUpperCase().slice(0, 40),
      discountType: promo.discountType,
      discountValue: Math.max(1, Math.round(promo.discountValue)),
      eligibleGameId: promo.eligibleGameId || '',
      startsAt: promo.startsAt || '',
      endsAt: promo.endsAt || '',
      isActive: promo.isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: existingId ? 'PROMOTION_UPDATED' : 'PROMOTION_CREATED',
      entityType: 'promotion',
      entityId: id,
      summary: `${promo.title} (${promo.discountValue} ${promo.discountType})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `promotions/${id}`);
  }
}

export async function adminToggleUserStatus(targetUser: UserRecord): Promise<void> {
  const nextStatus = targetUser.status === 'active' ? 'suspended' : 'active';
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await recordAuditLog({
      action: nextStatus === 'suspended' ? 'CUSTOMER_SUSPENDED' : 'CUSTOMER_REACTIVATED',
      entityType: 'user',
      entityId: targetUser.uid,
      summary: `Account ${targetUser.email} set to ${nextStatus}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUser.uid}`);
  }
}

export async function adminBroadcastAnnouncement(
  title: string,
  body: string,
  userIds: string[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const uid of userIds.slice(0, 100)) {
      batch.set(doc(db, 'notifications', genId('ann')), {
        userId: uid,
        audience: 'customer',
        type: 'announcement',
        title: title.trim().slice(0, 160),
        body: body.trim().slice(0, 600),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    await recordAuditLog({
      action: 'ANNOUNCEMENT_SENT',
      entityType: 'notification',
      entityId: 'broadcast',
      summary: `Sent "${title}" to ${Math.min(userIds.length, 100)} customers`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export async function adminSaveSettings(
  publicSettings: PublicSettings,
  aiSettings?: { aiSystemInstructions: string; aiKnowledgeBase: string }
): Promise<void> {
  try {
    await setDoc(doc(db, 'application_settings', 'public_config'), {
      scope: 'public',
      businessName: publicSettings.businessName.slice(0, 120),
      slogan: publicSettings.slogan.slice(0, 120),
      recipientName: publicSettings.recipientName.slice(0, 120),
      natcashNumber: publicSettings.natcashNumber.slice(0, 40),
      moncashNumber: publicSettings.moncashNumber.slice(0, 40),
      whatsappNumber: publicSettings.whatsappNumber.slice(0, 40),
      supportEmail: publicSettings.supportEmail.slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    if (aiSettings) {
      await setDoc(doc(db, 'application_settings', 'ai_config'), {
        scope: 'admin',
        aiSystemInstructions: aiSettings.aiSystemInstructions.slice(0, 4000),
        aiKnowledgeBase: aiSettings.aiKnowledgeBase.slice(0, 6000),
        updatedAt: serverTimestamp(),
      });
    }
    await recordAuditLog({
      action: 'SETTINGS_UPDATED',
      entityType: 'application_settings',
      entityId: 'public_config',
      summary: 'Updated business, payment, or AI assistant settings',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'application_settings');
  }
}

export async function adminUpdateSupportTicket(
  convId: string,
  updates: { status?: 'open' | 'escalated' | 'resolved'; assignedAdminId?: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'support_conversations', convId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `support_conversations/${convId}`);
  }
}

// ------------------------------------------------------------
// Backend Server Notification & Logging Bridge
// ------------------------------------------------------------
async function notifyBackendEvent(eventType: string, payload: Record<string, any>): Promise<void> {
  try {
    const headers = await getAuthTokenHeader();
    await fetch('/api/telegram/notify-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ eventType, ...payload }),
    });
  } catch {
    // Non-blocking
  }
}

async function triggerServerNotifications(params: {
  eventType: string;
  language: Language;
  customerEmail: string;
  customerName: string;
  reference: string;
  productName?: string;
  amountHtg?: number;
  method?: string;
  status?: string;
  reason?: string;
}): Promise<void> {
  try {
    const headers = await getAuthTokenHeader();
    const [emailRes, tgRes] = await Promise.all([
      fetch('/api/notifications/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(params),
      })
        .then((r) => r.json())
        .catch(() => ({ status: 'failed', error: 'Network error' })),
      fetch('/api/telegram/notify-admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(params),
      })
        .then((r) => r.json())
        .catch(() => ({ status: 'failed', error: 'Network error' })),
    ]);

    // Persist honest delivery logs (never falsify 'sent' if unconfigured or errored)
    const batch = writeBatch(db);
    if (params.customerEmail) {
      batch.set(doc(db, 'notification_logs', genId('nlog')), {
        channel: 'email',
        recipient: params.customerEmail.slice(0, 200),
        eventType: params.eventType.slice(0, 80),
        language: params.language,
        status: emailRes.status || 'failed',
        errorMessage: (emailRes.error || '').slice(0, 400),
        retryCount: emailRes.retryCount || 0,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'notification_logs', genId('nlog')), {
      channel: 'telegram',
      recipient: 'admin_telegram',
      eventType: params.eventType.slice(0, 80),
      language: params.language,
      status: tgRes.status || 'failed',
      errorMessage: (tgRes.error || '').slice(0, 400),
      retryCount: 0,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // non-blocking telemetry
  }
}
