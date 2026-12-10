import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Users,
  Gamepad2,
  Package,
  Tag,
  Bell,
  Headphones,
  Settings,
  ShieldCheck,
  RefreshCw,
  Download,
  CheckCircle2,
  XCircle,
  Eye,
  Upload,
  Plus,
  Trash2,
  Edit3,
  Send,
  AlertTriangle,
  Database,
  Bot,
  Search,
  Lock,
  ExternalLink,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useApp } from '../context/AppContext.tsx';
import { formatHtg } from '../data/officialCatalog.ts';
import {
  fetchAdminDashboardBundle,
  adminApproveDepositAtomic,
  adminRejectDeposit,
  adminUpdateOrderStatus,
  adminFetchOrderInternalNotes,
  adminSaveProduct,
  adminDeleteProduct,
  adminSaveGameArtwork,
  adminSavePromotion,
  adminToggleUserStatus,
  adminBroadcastAnnouncement,
  adminSaveSettings,
  adminUpdateSupportTicket,
  fetchSupportMessages,
  sendSupportMessage,
  seedOfficialCatalogIfEmpty,
  getAuthTokenHeader,
} from '../services/firestoreService.ts';
import type {
  OrderRecord,
  OrderStatus,
  DepositRecord,
  UserRecord,
  UserProfile,
  WalletAccount,
  NotificationRecord,
  NotificationLogRecord,
  SupportConversation,
  SupportMessage,
  AiConversationRecord,
  AuditLogRecord,
  AdminAiSettings,
  IntegrationStatus,
  Product,
  AvailabilityStatus,
  PublicSettings,
} from '../types/index.ts';

type AdminTab =
  | 'overview'
  | 'orders'
  | 'deposits'
  | 'customers'
  | 'games_catalog'
  | 'shopping_catalog'
  | 'promotions'
  | 'notifications'
  | 'support'
  | 'settings'
  | 'audit';

const ORDER_STATUSES: OrderStatus[] = [
  'pending',
  'awaiting_payment',
  'payment_verification',
  'processing',
  'completed',
  'failed',
  'cancelled',
  'refunded',
];

function formatDate(ts: any): string {
  if (!ts) return '—';
  const d = ts?.toDate ? ts.toDate() : new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function statusColor(status: string): string {
  switch (status) {
    case 'completed':
    case 'approved':
    case 'active':
    case 'resolved':
    case 'sent':
      return 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
    case 'pending':
    case 'awaiting_payment':
    case 'payment_verification':
    case 'processing':
    case 'open':
    case 'escalated':
      return 'text-amber-300 border-amber-500/30 bg-amber-500/10';
    case 'failed':
    case 'rejected':
    case 'cancelled':
    case 'suspended':
      return 'text-red-400 border-red-500/30 bg-red-500/10';
    case 'refunded':
      return 'text-sky-300 border-sky-500/30 bg-sky-500/10';
    default:
      return 'text-slate-300 border-white/15 bg-white/5';
  }
}

export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    firebaseUser,
    profile,
    games,
    products,
    promotions,
    settings,
    catalogSeeded,
    refreshCatalog,
    navigate,
    showToast,
    t,
  } = useApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  // Admin live data
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [deposits, setDeposits] = useState<DepositRecord[]>([]);
  const [users, setUsers] = useState<(UserRecord & { profile?: UserProfile; wallet?: WalletAccount })[]>([]);
  const [adminNotifs, setAdminNotifs] = useState<NotificationRecord[]>([]);
  const [notifLogs, setNotifLogs] = useState<NotificationLogRecord[]>([]);
  const [tickets, setTickets] = useState<SupportConversation[]>([]);
  const [aiLogs, setAiLogs] = useState<AiConversationRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [aiSettings, setAiSettings] = useState<AdminAiSettings>({
    scope: 'admin',
    aiSystemInstructions: '',
    aiKnowledgeBase: '',
  });
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);

  // Proof viewer modal state (uses Bearer auth fetch -> object URL)
  const [proofViewer, setProofViewer] = useState<{
    open: boolean;
    url: string | null;
    isPdf: boolean;
    title: string;
    loading: boolean;
    error: string;
  }>({ open: false, url: null, isPdf: false, title: '', loading: false, error: '' });

  // Orders filter & editor state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [editOrderStatus, setEditOrderStatus] = useState<OrderStatus>('processing');
  const [editFulfillment, setEditFulfillment] = useState('');
  const [editDeliveryStatus, setEditDeliveryStatus] = useState('');
  const [editInternalNotes, setEditInternalNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Deposits rejection modal
  const [rejectingDeposit, setRejectingDeposit] = useState<DepositRecord | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [processingDepositId, setProcessingDepositId] = useState<string | null>(null);

  // Customers search
  const [customerSearch, setCustomerSearch] = useState('');

  // Digital catalog management
  const [selectedGameFilter, setSelectedGameFilter] = useState<string>('all');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [prodForm, setProdForm] = useState<{
    id: string;
    gameId: string;
    categoryId: string;
    productType: 'digital' | 'physical';
    name: string;
    description: string;
    priceHtg: string;
    imageUrl: string;
    availabilityStatus: AvailabilityStatus;
    stockQuantity: string;
    deliveryInfo: string;
    isFeatured: boolean;
    isActive: boolean;
    sortOrder: string;
  }>({
    id: '',
    gameId: 'free-fire',
    categoryId: 'cat-free-fire',
    productType: 'digital',
    name: '',
    description: '',
    priceHtg: '150',
    imageUrl: '',
    availabilityStatus: 'available',
    stockQuantity: '10',
    deliveryInfo: '',
    isFeatured: false,
    isActive: true,
    sortOrder: '99',
  });
  const [uploadingImg, setUploadingImg] = useState(false);

  // Promotions form
  const [promoTitle, setPromoTitle] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'fixed_htg'>('percent');
  const [promoValue, setPromoValue] = useState('10');
  const [promoGameId, setPromoGameId] = useState('');
  const [promoEndsAt, setPromoEndsAt] = useState('');

  // Broadcast form
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);

  // Support ticket thread
  const [activeTicket, setActiveTicket] = useState<SupportConversation | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<PublicSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [bundle, headers] = await Promise.all([
        fetchAdminDashboardBundle(),
        getAuthTokenHeader(),
      ]);
      setOrders(bundle.orders);
      setDeposits(bundle.deposits);
      setUsers(bundle.users);
      setAdminNotifs(bundle.notifications);
      setNotifLogs(bundle.notificationLogs);
      setTickets(bundle.supportTickets);
      setAiLogs(bundle.aiLogs);
      setAuditLogs(bundle.auditLogs);
      if (bundle.aiSettings) setAiSettings(bundle.aiSettings);

      const intRes = await fetch('/api/integrations/status', { headers });
      if (intRes.ok) {
        setIntegrations(await intRes.json());
      }
    } catch (err: any) {
      showToast(err?.message || 'Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  // Authenticated private proof viewer
  const openProofViewer = async (proofUrl: string, title: string) => {
    if (!proofUrl) return;
    if (proofViewer.url) URL.revokeObjectURL(proofViewer.url);
    setProofViewer({ open: true, url: null, isPdf: false, title, loading: true, error: '' });
    try {
      const headers = await getAuthTokenHeader();
      const res = await fetch(proofUrl, { headers });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
        throw new Error(err.error || 'Could not load payment proof.');
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      setProofViewer({
        open: true,
        url: objUrl,
        isPdf: blob.type === 'application/pdf' || proofUrl.toLowerCase().endsWith('.pdf'),
        title,
        loading: false,
        error: '',
      });
    } catch (err: any) {
      setProofViewer({
        open: true,
        url: null,
        isPdf: false,
        title,
        loading: false,
        error: err?.message || 'Unable to load proof.',
      });
    }
  };

  const closeProofViewer = () => {
    if (proofViewer.url) URL.revokeObjectURL(proofViewer.url);
    setProofViewer({ open: false, url: null, isPdf: false, title: '', loading: false, error: '' });
  };

  // KPIs & Sales Chart Data
  const kpis = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const completedOrders = orders.filter((o) => o.status === 'completed');
    const pendingOrders = orders.filter((o) =>
      ['pending', 'awaiting_payment', 'payment_verification', 'processing'].includes(o.status)
    );
    const failedOrders = orders.filter((o) => ['failed', 'cancelled'].includes(o.status));
    const totalRevenueHtg = completedOrders.reduce((sum, o) => sum + (o.totalHtg || 0), 0);
    const todaySalesHtg = completedOrders
      .filter((o) => {
        const d = o.createdAt?.toDate ? o.createdAt.toDate() : null;
        return d && d.toISOString().slice(0, 10) === todayStr;
      })
      .reduce((sum, o) => sum + (o.totalHtg || 0), 0);
    const pendingDeposits = deposits.filter((d) => d.status === 'pending');
    const walletLiabilitiesHtg = users.reduce((sum, u) => sum + (u.wallet?.balanceHtg || 0), 0);

    return {
      totalOrders: orders.length,
      completedCount: completedOrders.length,
      pendingCount: pendingOrders.length,
      failedCount: failedOrders.length,
      totalRevenueHtg,
      todaySalesHtg,
      pendingDepositsCount: pendingDeposits.length,
      pendingDepositsHtg: pendingDeposits.reduce((s, d) => s + d.amountHtg, 0),
      customersCount: users.length,
      walletLiabilitiesHtg,
    };
  }, [orders, deposits, users]);

  const salesChartData = useMemo(() => {
    const byGame = new Map<string, { name: string; revenueHtg: number; orders: number }>();
    for (const g of games) {
      byGame.set(g.name, { name: g.name.split(' ')[0], revenueHtg: 0, orders: 0 });
    }
    for (const o of orders) {
      if (o.status === 'cancelled' || o.status === 'failed') continue;
      const key = o.gameName || 'Shopping';
      const existing = byGame.get(key) || { name: key.slice(0, 12), revenueHtg: 0, orders: 0 };
      existing.revenueHtg += o.totalHtg || 0;
      existing.orders += 1;
      byGame.set(key, existing);
    }
    return Array.from(byGame.values());
  }, [orders, games]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.reference.toLowerCase().includes(q) ||
        (o.customerName || '').toLowerCase().includes(q) ||
        (o.customerEmail || '').toLowerCase().includes(q) ||
        (o.gameName || '').toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        (o.playerUid || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        (u.profile?.fullName || '').toLowerCase().includes(q) ||
        (u.profile?.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, customerSearch]);

  const digitalProducts = useMemo(() => {
    return products.filter(
      (p) =>
        p.productType === 'digital' &&
        (selectedGameFilter === 'all' || p.gameId === selectedGameFilter)
    );
  }, [products, selectedGameFilter]);

  const physicalProducts = useMemo(
    () => products.filter((p) => p.productType === 'physical'),
    [products]
  );

  // Strict RBAC guard
  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <div className="p-8 rounded-xl bg-[#0D1B2A] border border-red-500/30 space-y-4">
          <Lock className="w-10 h-10 text-red-400 mx-auto" />
          <h1 className="text-xl font-bold text-white">Administrator Access Required</h1>
          <p className="text-sm text-slate-400">
            This panel is strictly restricted to verified CHEETAH XPRESS administrators.
          </p>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="px-5 py-2.5 bg-[#FFD13E] text-[#090805] font-bold text-sm rounded-lg cursor-pointer"
          >
            {t('nav_home')}
          </button>
        </div>
      </div>
    );
  }

  // Handlers
  const handleSeedCatalog = async () => {
    setSeeding(true);
    try {
      const res = await seedOfficialCatalogIfEmpty();
      await refreshCatalog();
      showToast(
        res.seeded
          ? `Seeded ${res.count} official HTG products into Firestore.`
          : 'Official catalog is already populated in Firestore.',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Seeding failed', 'error');
    } finally {
      setSeeding(false);
    }
  };

  const handleOpenOrderDetail = async (order: OrderRecord) => {
    setSelectedOrder(order);
    setEditOrderStatus(order.status);
    setEditFulfillment(order.fulfillmentInfo || '');
    setEditDeliveryStatus(order.deliveryStatus || '');
    setEditInternalNotes('');
    const notes = await adminFetchOrderInternalNotes(order.id);
    setEditInternalNotes(notes);
  };

  const handleSaveOrderUpdate = async () => {
    if (!selectedOrder) return;
    setSavingOrder(true);
    try {
      await adminUpdateOrderStatus({
        order: selectedOrder,
        newStatus: editOrderStatus,
        fulfillmentInfo: editFulfillment,
        deliveryStatus: editDeliveryStatus,
        internalNotes: editInternalNotes,
      });
      showToast(`Order ${selectedOrder.reference} updated to ${editOrderStatus}.`, 'success');
      setSelectedOrder(null);
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update order', 'error');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleExportOrdersCsv = () => {
    const headers = [
      'Reference',
      'Date',
      'Customer',
      'Email',
      'Phone',
      'Kind',
      'Game',
      'Product',
      'Qty',
      'PlayerUID',
      'Server',
      'PaymentMethod',
      'PaymentRef',
      'SubtotalHTG',
      'DiscountHTG',
      'TotalHTG',
      'Status',
    ];
    const escape = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredOrders.map((o) =>
      [
        o.reference,
        formatDate(o.createdAt),
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.orderKind,
        o.gameName,
        o.productName,
        o.quantity,
        o.playerUid,
        o.playerServer,
        o.paymentMethod,
        o.paymentReference,
        o.subtotalHtg,
        o.discountHtg,
        o.totalHtg,
        o.status,
      ]
        .map(escape)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cheetah-xpress-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApproveDeposit = async (dep: DepositRecord) => {
    setProcessingDepositId(dep.id);
    try {
      await adminApproveDepositAtomic(dep);
      showToast(`Deposit ${dep.reference} approved (+${formatHtg(dep.amountHtg)}).`, 'success');
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Deposit approval failed', 'error');
    } finally {
      setProcessingDepositId(null);
    }
  };

  const handleRejectDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingDeposit || !rejectReason.trim()) return;
    setProcessingDepositId(rejectingDeposit.id);
    try {
      await adminRejectDeposit(rejectingDeposit, rejectReason);
      showToast(`Deposit ${rejectingDeposit.reference} rejected.`, 'info');
      setRejectingDeposit(null);
      setRejectReason('');
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Deposit rejection failed', 'error');
    } finally {
      setProcessingDepositId(null);
    }
  };

  const handleUploadProductImage = async (file: File): Promise<string | null> => {
    setUploadingImg(true);
    try {
      const headers = await getAuthTokenHeader();
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers,
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Image upload failed');
      showToast('Image uploaded successfully.', 'success');
      return data.imageUrl;
    } catch (err: any) {
      showToast(err?.message || 'Upload failed', 'error');
      return null;
    } finally {
      setUploadingImg(false);
    }
  };

  const openProductEditor = (prod: Product | null, type: 'digital' | 'physical') => {
    if (prod) {
      setEditingProduct(prod);
      setIsCreatingProduct(false);
      setProdForm({
        id: prod.id,
        gameId: prod.gameId || 'free-fire',
        categoryId: prod.categoryId,
        productType: prod.productType,
        name: prod.name,
        description: prod.description || '',
        priceHtg: String(prod.priceHtg),
        imageUrl: prod.imageUrl || '',
        availabilityStatus: prod.availabilityStatus,
        stockQuantity: String(prod.stockQuantity ?? 0),
        deliveryInfo: prod.deliveryInfo || '',
        isFeatured: Boolean(prod.isFeatured),
        isActive: prod.isActive,
        sortOrder: String(prod.sortOrder ?? 99),
      });
    } else {
      setEditingProduct(null);
      setIsCreatingProduct(true);
      const defaultGameId = selectedGameFilter !== 'all' ? selectedGameFilter : 'free-fire';
      setProdForm({
        id: '',
        gameId: type === 'digital' ? defaultGameId : '',
        categoryId: type === 'digital' ? `cat-${defaultGameId}` : 'cat-shopping',
        productType: type,
        name: '',
        description: '',
        priceHtg: type === 'digital' ? '150' : '1500',
        imageUrl: '',
        availabilityStatus: 'available',
        stockQuantity: type === 'physical' ? '10' : '0',
        deliveryInfo: type === 'physical' ? 'Port-au-Prince / Livrezon lokal 24-48h' : '',
        isFeatured: false,
        isActive: true,
        sortOrder: '99',
      });
    }
  };

  const handleSaveProductForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(prodForm.priceHtg);
    if (!prodForm.name.trim() || Number.isNaN(price) || price < 1) {
      showToast('Enter a valid product name and HTG price.', 'error');
      return;
    }
    try {
      await adminSaveProduct(
        {
          id: prodForm.id,
          gameId: prodForm.productType === 'digital' ? prodForm.gameId : '',
          categoryId:
            prodForm.productType === 'digital' ? `cat-${prodForm.gameId}` : 'cat-shopping',
          productType: prodForm.productType,
          name: prodForm.name,
          description: prodForm.description,
          priceHtg: price,
          imageUrl: prodForm.imageUrl,
          availabilityStatus: prodForm.availabilityStatus,
          stockQuantity: prodForm.productType === 'physical' ? Number(prodForm.stockQuantity || 0) : undefined,
          deliveryInfo: prodForm.productType === 'physical' ? prodForm.deliveryInfo : undefined,
          isFeatured: prodForm.isFeatured,
          isActive: prodForm.isActive,
          sortOrder: Number(prodForm.sortOrder || 99),
        },
        isCreatingProduct
      );
      showToast(isCreatingProduct ? 'Product created.' : 'Product updated.', 'success');
      setEditingProduct(null);
      setIsCreatingProduct(false);
      await refreshCatalog();
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save product', 'error');
    }
  };

  const handleDeleteProduct = async (prod: Product) => {
    try {
      await adminDeleteProduct(prod);
      showToast(`Deleted ${prod.name}.`, 'info');
      await refreshCatalog();
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoTitle.trim()) return;
    try {
      await adminSavePromotion({
        title: promoTitle,
        description: promoDesc,
        code: promoCode,
        discountType: promoType,
        discountValue: Number(promoValue || 5),
        eligibleGameId: promoGameId,
        startsAt: new Date().toISOString().slice(0, 10),
        endsAt: promoEndsAt,
        isActive: true,
      });
      showToast('Promotion campaign saved.', 'success');
      setPromoTitle('');
      setPromoDesc('');
      setPromoCode('');
      setPromoEndsAt('');
      await refreshCatalog();
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to create promotion', 'error');
    }
  };

  const handleTogglePromo = async (promo: (typeof promotions)[number]) => {
    try {
      await adminSavePromotion({ ...promo, isActive: !promo.isActive }, promo.id);
      await refreshCatalog();
      showToast('Promotion status updated.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update promotion', 'error');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    setBroadcasting(true);
    try {
      const uids = users.map((u) => u.uid);
      await adminBroadcastAnnouncement(broadcastTitle, broadcastBody, uids);
      showToast(`Announcement sent to ${uids.length} accounts.`, 'success');
      setBroadcastTitle('');
      setBroadcastBody('');
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Broadcast failed', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  const handleOpenTicket = async (ticket: SupportConversation) => {
    setActiveTicket(ticket);
    const msgs = await fetchSupportMessages(ticket.id);
    setTicketMessages(msgs);
  };

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket || !firebaseUser || !replyText.trim()) return;
    setSendingReply(true);
    try {
      await sendSupportMessage({
        convId: activeTicket.id,
        senderId: firebaseUser.uid,
        senderRole: 'admin',
        senderName: profile?.fullName || 'CHEETAH XPRESS Admin',
        body: replyText,
      });
      setReplyText('');
      const msgs = await fetchSupportMessages(activeTicket.id);
      setTicketMessages(msgs);
      await loadAdminData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to send reply', 'error');
    } finally {
      setSendingReply(false);
    }
  };

  const handleSaveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await adminSaveSettings(settingsForm, {
        aiSystemInstructions: aiSettings.aiSystemInstructions,
        aiKnowledgeBase: aiSettings.aiKnowledgeBase,
      });
      await refreshCatalog();
      showToast('Platform & AI settings saved.', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save settings', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestTelegram = async () => {
    setTestingTelegram(true);
    try {
      const headers = await getAuthTokenHeader();
      const res = await fetch('/api/telegram/test', { method: 'POST', headers });
      const data = await res.json();
      if (data.ok) {
        showToast(`Telegram connected (@${data.botUsername}).`, 'success');
      } else {
        showToast(data.error || 'Telegram not configured.', 'info');
      }
    } catch {
      showToast('Telegram test failed.', 'error');
    } finally {
      setTestingTelegram(false);
    }
  };

  const navItems: { id: AdminTab; label: string; icon: React.ComponentType<any>; badge?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: kpis.pendingCount || undefined },
    { id: 'deposits', label: 'Deposits', icon: Wallet, badge: kpis.pendingDepositsCount || undefined },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'games_catalog', label: 'Game Catalog', icon: Gamepad2 },
    { id: 'shopping_catalog', label: 'Shopping', icon: Package },
    { id: 'promotions', label: 'Promotions', icon: Tag },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: adminNotifs.filter((n) => !n.isRead).length || undefined },
    { id: 'support', label: 'Support & AI', icon: Headphones, badge: tickets.filter((tk) => tk.status !== 'resolved').length || undefined },
    { id: 'settings', label: 'Settings & APIs', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[#FFD13E]">
            CHEETAH XPRESS · Control Center
          </p>
          <h1 className="text-2xl font-bold text-white mt-1">Administration Panel</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!catalogSeeded && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedCatalog}
              className="flex items-center gap-2 px-4 py-2 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>{seeding ? 'Seeding...' : 'Seed Official 56-Product Catalog'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={loadAdminData}
            className="flex items-center gap-2 px-3.5 py-2 bg-[#0D1B2A] border border-white/15 hover:border-white/30 text-slate-200 text-xs font-medium rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Main Responsive Layout: Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Sidebar / Mobile Scrollable Tabs */}
        <aside className="lg:col-span-3">
          <div className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#5426A8]/30 border border-[#FFD13E]/60 text-white'
                      : 'bg-[#0D1B2A]/60 border border-white/5 text-slate-400 hover:text-white hover:border-white/15'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className={`w-4 h-4 ${active ? 'text-[#FFD13E]' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="px-1.5 py-0.5 text-[11px] font-mono font-bold rounded bg-[#FFD13E] text-[#090805]">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Panel Content */}
        <div className="lg:col-span-9 min-w-0 space-y-6">
          {/* ================= OVERVIEW ================= */}
          {tab === 'overview' && (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Revenue', val: formatHtg(kpis.totalRevenueHtg), sub: `Today: ${formatHtg(kpis.todaySalesHtg)}`, accent: 'text-[#FFD13E]' },
                  { label: 'Orders', val: String(kpis.totalOrders), sub: `${kpis.completedCount} done · ${kpis.pendingCount} pending`, accent: 'text-white' },
                  { label: 'Pending Deposits', val: String(kpis.pendingDepositsCount), sub: formatHtg(kpis.pendingDepositsHtg), accent: 'text-amber-300' },
                  { label: 'Customers / Wallets', val: String(kpis.customersCount), sub: `Liabilities: ${formatHtg(kpis.walletLiabilitiesHtg)}`, accent: 'text-emerald-400' },
                ].map((card) => (
                  <div key={card.label} className="p-4 rounded-xl bg-[#0D1B2A] border border-white/10">
                    <p className="text-xs text-slate-400">{card.label}</p>
                    <p className={`text-xl font-bold font-mono tabular-nums mt-1 ${card.accent}`}>{card.val}</p>
                    <p className="text-[11px] text-slate-400 mt-1 font-mono">{card.sub}</p>
                  </div>
                ))}
              </div>

              {/* Revenue by Game Chart */}
              <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-sm font-bold text-white">Order Volume by Category (HTG)</h2>
                  <span className="text-xs text-slate-400 font-mono">Live Firestore Data</span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salesChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0A1628',
                          border: '1px solid rgba(255,255,255,0.12)',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="revenueHtg" name="Volume (HTG)" fill="#FFD13E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Recent Orders & Pending Deposits Side-by-Side */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Recent Orders</h3>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs text-[#FFD13E] hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {orders.length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">No orders recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {orders.slice(0, 5).map((o) => (
                        <div key={o.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-mono text-white truncate">{o.reference}</p>
                            <p className="text-slate-400 truncate">{o.productName}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono text-[#FFD13E] font-semibold">{formatHtg(o.totalHtg)}</p>
                            <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded border text-[10px] ${statusColor(o.status)}`}>
                              {o.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Pending Deposit Queue</h3>
                    <button
                      type="button"
                      onClick={() => setTab('deposits')}
                      className="text-xs text-[#FFD13E] hover:underline cursor-pointer"
                    >
                      Review queue
                    </button>
                  </div>
                  {deposits.filter((d) => d.status === 'pending').length === 0 ? (
                    <p className="text-xs text-slate-400 py-4">No pending deposits right now.</p>
                  ) : (
                    <div className="divide-y divide-white/5">
                      {deposits
                        .filter((d) => d.status === 'pending')
                        .slice(0, 5)
                        .map((dep) => (
                          <div key={dep.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-white truncate">{dep.customerName || dep.customerEmail}</p>
                              <p className="font-mono text-slate-400 truncate">
                                {dep.method.toUpperCase()} · {dep.txReference}
                              </p>
                            </div>
                            <span className="font-mono text-amber-300 font-bold shrink-0">
                              {formatHtg(dep.amountHtg)}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* ================= ORDERS ================= */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3 justify-between">
                <div className="flex flex-1 gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search ref, email, game, UID..."
                      className="w-full pl-9 pr-3 py-2 bg-[#0D1B2A] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                    />
                  </div>
                  <select
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-[#0D1B2A] border border-white/10 rounded-lg text-xs text-white focus:outline-none focus:border-[#FFD13E]"
                  >
                    <option value="all">All Statuses</option>
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-lg cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Export CSV</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#0D1B2A] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0A1628] text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Ref / Date</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Product / Target</th>
                      <th className="px-4 py-3">Payment</th>
                      <th className="px-4 py-3 text-right">Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No orders match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => (
                        <tr key={o.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <p className="font-mono font-semibold text-white">{o.reference}</p>
                            <p className="text-[11px] text-slate-400">{formatDate(o.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-white">{o.customerName}</p>
                            <p className="text-[11px] text-slate-400">{o.customerEmail}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-white font-medium">
                              {o.gameName ? `${o.gameName} · ` : ''}
                              {o.productName} {o.quantity > 1 ? `×${o.quantity}` : ''}
                            </p>
                            <p className="font-mono text-[11px] text-[#FFD13E]">
                              {o.playerUid
                                ? `UID: ${o.playerUid}${o.playerServer ? ` (${o.playerServer})` : ''}`
                                : o.deliveryAddress || '—'}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="uppercase text-slate-200">{o.paymentMethod}</p>
                            {o.paymentReference && (
                              <p className="font-mono text-[11px] text-slate-400">{o.paymentReference}</p>
                            )}
                            {o.proofUrl && (
                              <button
                                type="button"
                                onClick={() => openProofViewer(o.proofUrl!, `Order ${o.reference} Proof`)}
                                className="inline-flex items-center gap-1 text-[11px] text-[#FFD13E] hover:underline mt-0.5 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                View Proof
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#FFD13E]">
                            {formatHtg(o.totalHtg)}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${statusColor(o.status)}`}>
                              {o.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenOrderDetail(o)}
                              className="px-3 py-1.5 bg-[#5426A8] hover:bg-[#6631C7] text-white rounded text-xs font-medium cursor-pointer"
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= DEPOSITS ================= */}
          {tab === 'deposits' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#0D1B2A] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0A1628] text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Ref / Date</th>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Method & Tx Ref</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Proof</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {deposits.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No wallet deposit requests submitted yet.
                        </td>
                      </tr>
                    ) : (
                      deposits.map((dep) => (
                        <tr key={dep.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <p className="font-mono font-semibold text-white">{dep.reference}</p>
                            <p className="text-[11px] text-slate-400">{formatDate(dep.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-white">{dep.customerName}</p>
                            <p className="text-[11px] text-slate-400">{dep.customerEmail}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="uppercase font-semibold text-white">{dep.method}</p>
                            <p className="font-mono text-[11px] text-slate-300">{dep.txReference}</p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#FFD13E]">
                            {formatHtg(dep.amountHtg)}
                          </td>
                          <td className="px-4 py-3">
                            {dep.proofUrl ? (
                              <button
                                type="button"
                                onClick={() => openProofViewer(dep.proofUrl!, `Deposit ${dep.reference} Proof`)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-white/10 hover:bg-white/15 rounded text-[#FFD13E] cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Proof
                              </button>
                            ) : (
                              <span className="text-slate-500">None</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${statusColor(dep.status)}`}>
                              {dep.status}
                            </span>
                            {dep.rejectionReason && (
                              <p className="text-[11px] text-red-300 mt-1 max-w-[160px] truncate">
                                {dep.rejectionReason}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {dep.status === 'pending' ? (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  type="button"
                                  disabled={processingDepositId === dep.id}
                                  onClick={() => handleApproveDeposit(dep)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded cursor-pointer disabled:opacity-50"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={processingDepositId === dep.id}
                                  onClick={() => setRejectingDeposit(dep)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-600/80 hover:bg-red-600 text-white font-semibold rounded cursor-pointer disabled:opacity-50"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-500">Reviewed</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= CUSTOMERS ================= */}
          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="relative max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customers by name, email, or phone..."
                  className="w-full pl-9 pr-3 py-2 bg-[#0D1B2A] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                />
              </div>

              <div className="rounded-xl bg-[#0D1B2A] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0A1628] text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3">Role</th>
                      <th className="px-4 py-3">Language</th>
                      <th className="px-4 py-3 text-right">Wallet HTG</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {filteredCustomers.map((u) => {
                      const orderCount = orders.filter((o) => o.userId === u.uid).length;
                      return (
                        <tr key={u.uid} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-white">{u.profile?.fullName || '—'}</p>
                            <p className="text-[11px] text-slate-400">{u.email}</p>
                            {u.profile?.phone && (
                              <p className="font-mono text-[11px] text-slate-400">{u.profile.phone}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 uppercase font-mono text-slate-300">{u.role}</td>
                          <td className="px-4 py-3 uppercase font-mono text-slate-400">
                            {u.profile?.preferredLanguage || 'ht'}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#FFD13E]">
                            {formatHtg(u.wallet?.balanceHtg || 0)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-white">{orderCount}</td>
                          <td className="px-4 py-3">
                            <span className={`px-2 py-0.5 rounded border text-[11px] ${statusColor(u.status)}`}>
                              {u.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {u.role === 'customer' ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminToggleUserStatus(u);
                                  showToast(`Updated ${u.email} status.`, 'info');
                                  await loadAdminData();
                                }}
                                className={`px-3 py-1 rounded text-xs font-medium cursor-pointer ${
                                  u.status === 'active'
                                    ? 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                                    : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30'
                                }`}
                              >
                                {u.status === 'active' ? 'Suspend' : 'Reactivate'}
                              </button>
                            ) : (
                              <span className="text-slate-500">Protected</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= GAME CATALOG ================= */}
          {tab === 'games_catalog' && (
            <div className="space-y-4">
              {/* Game Artwork Uploader Row */}
              <div className="p-4 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-white">Game Categories & Custom Artwork</h2>
                  <button
                    type="button"
                    onClick={() => openProductEditor(null, 'digital')}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add Digital Pack
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {games.map((g) => (
                    <div
                      key={g.id}
                      className="p-3 rounded-lg bg-[#0A1628] border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{g.name}</p>
                        <p className="text-[11px] text-slate-400">{g.currencyLabel}</p>
                      </div>
                      <label className="px-2 py-1 bg-white/10 hover:bg-white/15 rounded text-[11px] text-[#FFD13E] cursor-pointer shrink-0 flex items-center gap-1">
                        <Upload className="w-3 h-3" />
                        <span>Art</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const url = await handleUploadProductImage(f);
                            if (url) {
                              await adminSaveGameArtwork(g, url);
                              await refreshCatalog();
                            }
                          }}
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>

              {/* Filter by Game */}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedGameFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    selectedGameFilter === 'all'
                      ? 'bg-[#FFD13E] text-[#090805] font-bold'
                      : 'bg-[#0D1B2A] text-slate-300 border border-white/10'
                  }`}
                >
                  All Games ({products.filter((p) => p.productType === 'digital').length})
                </button>
                {games.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGameFilter(g.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      selectedGameFilter === g.id
                        ? 'bg-[#FFD13E] text-[#090805] font-bold'
                        : 'bg-[#0D1B2A] text-slate-300 border border-white/10'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>

              {/* Digital Products Table */}
              <div className="rounded-xl bg-[#0D1B2A] border border-white/10 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0A1628] text-slate-400 uppercase border-b border-white/10">
                    <tr>
                      <th className="px-4 py-3">Game</th>
                      <th className="px-4 py-3">Package</th>
                      <th className="px-4 py-3 text-right">Price (HTG)</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {digitalProducts.map((p) => {
                      const g = games.find((x) => x.id === p.gameId);
                      return (
                        <tr key={p.id} className="hover:bg-white/[0.02]">
                          <td className="px-4 py-3 text-slate-300">{g?.name || p.gameId}</td>
                          <td className="px-4 py-3 font-medium text-white">
                            {p.name}
                            {p.isFeatured && (
                              <span className="ml-2 text-[10px] font-mono text-[#FFD13E]">★ Featured</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#FFD13E]">
                            {formatHtg(p.priceHtg)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded border text-[11px] ${statusColor(
                                p.availabilityStatus === 'available' ? 'active' : p.availabilityStatus
                              )}`}
                            >
                              {p.availabilityStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openProductEditor(p, 'digital')}
                                className="p-1.5 text-slate-300 hover:text-[#FFD13E] cursor-pointer"
                                title="Edit"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                className="p-1.5 text-slate-400 hover:text-red-400 cursor-pointer"
                                title="Delete"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================= PHYSICAL SHOPPING CATALOG ================= */}
          {tab === 'shopping_catalog' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-xl bg-[#0D1B2A] border border-white/10">
                <div>
                  <h2 className="text-sm font-bold text-white">Physical E-Commerce (Shopping)</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Add real physical products anytime without code changes. Currently {physicalProducts.length} items listed.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openProductEditor(null, 'physical')}
                  className="flex items-center gap-1.5 px-4 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Add Physical Product
                </button>
              </div>

              {physicalProducts.length === 0 ? (
                <div className="p-10 text-center rounded-xl bg-[#0D1B2A] border border-white/10">
                  <Package className="w-10 h-10 text-slate-500 mx-auto mb-3" />
                  <p className="text-sm text-white font-semibold">Shopping catalog is intentionally empty</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Customers currently see: &ldquo;Nouvo pwodwi ap disponib byento.&rdquo; Click &ldquo;Add Physical Product&rdquo; above whenever you have real stock ready.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {physicalProducts.map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-[#0D1B2A] border border-white/10 flex gap-4 items-start"
                    >
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          className="w-20 h-20 object-cover rounded-lg border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-lg bg-[#0A1628] border border-white/10 flex items-center justify-center shrink-0">
                          <Package className="w-6 h-6 text-slate-500" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-white truncate">{p.name}</p>
                        <p className="font-mono text-sm font-bold text-[#FFD13E] mt-0.5">
                          {formatHtg(p.priceHtg)}
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Stock: {p.stockQuantity ?? 0} · {p.availabilityStatus}
                        </p>
                        <div className="flex gap-2 mt-3">
                          <button
                            type="button"
                            onClick={() => openProductEditor(p, 'physical')}
                            className="px-3 py-1 bg-white/10 hover:bg-white/15 text-xs text-white rounded cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            className="px-3 py-1 bg-red-500/15 hover:bg-red-500/25 text-xs text-red-300 rounded cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ================= PROMOTIONS ================= */}
          {tab === 'promotions' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreatePromo}
                className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-4"
              >
                <h2 className="text-sm font-bold text-white">Create Promotion / Discount Code</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={promoTitle}
                    onChange={(e) => setPromoTitle(e.target.value)}
                    placeholder="Campaign title (e.g. Weekend Free Fire Bonus)"
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-[#FFD13E]"
                  />
                  <input
                    type="text"
                    required
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Promo code (e.g. CHEETAH10)"
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono uppercase text-white focus:outline-none focus:border-[#FFD13E]"
                  />
                  <select
                    value={promoType}
                    onChange={(e) => setPromoType(e.target.value as 'percent' | 'fixed_htg')}
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="fixed_htg">Fixed HTG Discount</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    required
                    value={promoValue}
                    onChange={(e) => setPromoValue(e.target.value)}
                    placeholder="Discount value"
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm font-mono text-white"
                  />
                  <select
                    value={promoGameId}
                    onChange={(e) => setPromoGameId(e.target.value)}
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                  >
                    <option value="">All Games & Products</option>
                    {games.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={promoEndsAt}
                    onChange={(e) => setPromoEndsAt(e.target.value)}
                    className="px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                  />
                </div>
                <input
                  type="text"
                  value={promoDesc}
                  onChange={(e) => setPromoDesc(e.target.value)}
                  placeholder="Short description shown to customers"
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
                >
                  Save Promotion
                </button>
              </form>

              <div className="space-y-3">
                {promotions.length === 0 ? (
                  <p className="text-xs text-slate-400">No promotions created yet.</p>
                ) : (
                  promotions.map((pr) => (
                    <div
                      key={pr.id}
                      className="p-4 rounded-xl bg-[#0D1B2A] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm font-bold text-white">{pr.title}</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Code: <span className="font-mono text-[#FFD13E]">{pr.code || 'AUTO'}</span> ·{' '}
                          {pr.discountType === 'percent' ? `${pr.discountValue}%` : formatHtg(pr.discountValue)} off
                          {pr.endsAt ? ` · Ends ${pr.endsAt}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTogglePromo(pr)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          pr.isActive
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {pr.isActive ? 'Active (Click to Pause)' : 'Paused (Click to Activate)'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ================= NOTIFICATIONS & DELIVERY LOGS ================= */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <form
                onSubmit={handleBroadcast}
                className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3"
              >
                <h2 className="text-sm font-bold text-white">Broadcast In-App Announcement</h2>
                <input
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                />
                <textarea
                  required
                  rows={3}
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  placeholder="Message sent to registered customer accounts..."
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-sm text-white"
                />
                <button
                  type="submit"
                  disabled={broadcasting}
                  className="px-5 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {broadcasting ? 'Sending...' : `Broadcast to ${users.length} Users`}
                </button>
              </form>

              {/* Email & Telegram Delivery Logs */}
              <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3">
                <h3 className="text-sm font-bold text-white">Real Delivery Logs (Email & Telegram)</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-white/10">
                      <tr>
                        <th className="py-2 pr-3">Channel</th>
                        <th className="py-2 pr-3">Event</th>
                        <th className="py-2 pr-3">Recipient</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {notifLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-slate-400">
                            No outbound email/Telegram logs recorded yet.
                          </td>
                        </tr>
                      ) : (
                        notifLogs.slice(0, 40).map((log) => (
                          <tr key={log.id}>
                            <td className="py-2 pr-3 uppercase font-mono text-white">{log.channel}</td>
                            <td className="py-2 pr-3 text-slate-300">{log.eventType}</td>
                            <td className="py-2 pr-3 font-mono text-slate-400">{log.recipient}</td>
                            <td className="py-2 pr-3">
                              <span className={`px-2 py-0.5 rounded border text-[10px] ${statusColor(log.status)}`}>
                                {log.status}
                              </span>
                            </td>
                            <td className="py-2 text-slate-400 max-w-xs truncate">{log.errorMessage || 'OK'}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= SUPPORT CENTER & AI ================= */}
          {tab === 'support' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Tickets List */}
                <div className="lg:col-span-5 p-4 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-2.5 max-h-[460px] overflow-y-auto">
                  <h2 className="text-sm font-bold text-white mb-2">Human Support Queue ({tickets.length})</h2>
                  {tickets.length === 0 ? (
                    <p className="text-xs text-slate-400">No support tickets yet.</p>
                  ) : (
                    tickets.map((tk) => (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => handleOpenTicket(tk)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          activeTicket?.id === tk.id
                            ? 'bg-[#5426A8]/25 border-[#FFD13E]/60'
                            : 'bg-[#0A1628] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">{tk.subject}</span>
                          <span className={`px-1.5 py-0.5 rounded border text-[10px] ${statusColor(tk.status)}`}>
                            {tk.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 truncate">
                          {tk.customerName} · {tk.language.toUpperCase()}
                        </p>
                      </button>
                    ))
                  )}
                </div>

                {/* Active Conversation */}
                <div className="lg:col-span-7 p-4 rounded-xl bg-[#0D1B2A] border border-white/10 flex flex-col h-[460px]">
                  {activeTicket ? (
                    <>
                      <div className="flex items-center justify-between pb-3 border-b border-white/10">
                        <div>
                          <p className="text-sm font-bold text-white">{activeTicket.subject}</p>
                          <p className="text-xs text-slate-400">
                            {activeTicket.customerName} ({activeTicket.customerEmail})
                            {activeTicket.orderReference ? ` · Ref: ${activeTicket.orderReference}` : ''}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {activeTicket.status !== 'resolved' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await adminUpdateSupportTicket(activeTicket.id, {
                                  status: 'resolved',
                                  assignedAdminId: firebaseUser?.uid,
                                });
                                showToast('Ticket marked resolved.', 'success');
                                await loadAdminData();
                                setActiveTicket((prev) => (prev ? { ...prev, status: 'resolved' } : null));
                              }}
                              className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded cursor-pointer"
                            >
                              Resolve
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
                        {ticketMessages.map((m) => (
                          <div
                            key={m.id}
                            className={`p-3 rounded-lg text-xs max-w-[85%] ${
                              m.senderRole === 'admin'
                                ? 'ml-auto bg-[#5426A8]/40 border border-[#FFD13E]/30 text-white'
                                : 'bg-[#0A1628] border border-white/10 text-slate-200'
                            }`}
                          >
                            <p className="text-[10px] text-slate-400 mb-1">
                              {m.senderName || m.senderRole} · {formatDate(m.createdAt)}
                            </p>
                            <p className="whitespace-pre-wrap">{m.body}</p>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleSendAdminReply} className="pt-3 border-t border-white/10 flex gap-2">
                        <input
                          type="text"
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Reply to customer..."
                          className="flex-1 px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-xs text-white"
                        />
                        <button
                          type="submit"
                          disabled={sendingReply}
                          className="px-4 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                      Select a support ticket on the left to view messages and reply.
                    </div>
                  )}
                </div>
              </div>

              {/* Cheetah AI Logs */}
              <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-3">
                <div className="flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#FFD13E]" />
                  <h3 className="text-sm font-bold text-white">Recent Cheetah AI Conversations ({aiLogs.length})</h3>
                </div>
                {aiLogs.length === 0 ? (
                  <p className="text-xs text-slate-400">No AI chats logged yet.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {aiLogs.slice(0, 20).map((log) => (
                      <div key={log.id} className="p-3 rounded-lg bg-[#0A1628] border border-white/5 text-xs space-y-1">
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span className="font-mono uppercase">{log.language}</span>
                          <span>{formatDate(log.createdAt)}</span>
                        </div>
                        <p className="text-white">
                          <span className="text-[#FFD13E] font-semibold">User:</span> {log.userMessage}
                        </p>
                        <p className="text-slate-300 line-clamp-2">
                          <span className="text-purple-300 font-semibold">Cheetah AI:</span> {log.assistantReply}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= SETTINGS & INTEGRATIONS ================= */}
          {tab === 'settings' && (
            <div className="space-y-6">
              {/* Live Server Integration Status */}
              <div className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-4">
                <h2 className="text-sm font-bold text-white">Integration Readiness (Live Server Status)</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">Cheetah AI (Gemini)</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${integrations?.gemini.configured ? statusColor('active') : statusColor('pending')}`}>
                        {integrations?.gemini.configured ? 'Configured' : 'Needs GEMINI_API_KEY'}
                      </span>
                    </div>
                    <p className="text-slate-400 font-mono">Model: {integrations?.gemini.model || 'gemini-4-hydrogen'}</p>
                  </div>

                  <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">Kobara Payment Gateway</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${integrations?.kobara.configured ? statusColor('active') : statusColor('pending')}`}>
                        {integrations?.kobara.configured ? `Active (${integrations.kobara.mode})` : 'Awaiting Credentials'}
                      </span>
                    </div>
                    <p className="text-slate-400">
                      Webhook: <code className="text-[#FFD13E]">/api/webhooks/kobara</code>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Set KOBARA_API_BASE_URL, KOBARA_SECRET_KEY &amp; KOBARA_WEBHOOK_SECRET in Secrets.
                    </p>
                  </div>

                  <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">Telegram Bot API</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${integrations?.telegram.configured ? statusColor('active') : statusColor('pending')}`}>
                        {integrations?.telegram.configured ? 'Token Set' : 'Not Configured'}
                      </span>
                    </div>
                    <p className="text-slate-400">
                      Webhook: <code className="text-[#FFD13E]">/api/webhooks/telegram</code>
                    </p>
                    <button
                      type="button"
                      disabled={testingTelegram}
                      onClick={handleTestTelegram}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/15 text-white rounded text-[11px] font-semibold cursor-pointer"
                    >
                      {testingTelegram ? 'Testing...' : 'Test Telegram Connection'}
                    </button>
                  </div>

                  <div className="p-4 rounded-lg bg-[#0A1628] border border-white/10 space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-white">Email Dispatcher</span>
                      <span className={`px-2 py-0.5 rounded border text-[10px] ${integrations?.email.configured ? statusColor('active') : statusColor('pending')}`}>
                        {integrations?.email.configured ? integrations.email.provider.toUpperCase() : 'Not Configured'}
                      </span>
                    </div>
                    <p className="text-slate-400 truncate">From: {integrations?.email.from || '—'}</p>
                    <p className="text-[11px] text-slate-500">Set RESEND_API_KEY or SMTP_* in Secrets.</p>
                  </div>
                </div>
              </div>

              {/* Editable Business, Payment & AI Knowledge Settings */}
              <form
                onSubmit={handleSaveAllSettings}
                className="p-5 rounded-xl bg-[#0D1B2A] border border-white/10 space-y-4"
              >
                <h2 className="text-sm font-bold text-white">Business, Payment Accounts &amp; Cheetah AI Knowledge</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Business Name</label>
                    <input
                      type="text"
                      value={settingsForm.businessName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, businessName: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Slogan</label>
                    <input
                      type="text"
                      value={settingsForm.slogan}
                      onChange={(e) => setSettingsForm({ ...settingsForm, slogan: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Official Payment Recipient</label>
                    <input
                      type="text"
                      value={settingsForm.recipientName}
                      onChange={(e) => setSettingsForm({ ...settingsForm, recipientName: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">NatCash Number</label>
                    <input
                      type="text"
                      value={settingsForm.natcashNumber}
                      onChange={(e) => setSettingsForm({ ...settingsForm, natcashNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">MonCash Number</label>
                    <input
                      type="text"
                      value={settingsForm.moncashNumber}
                      onChange={(e) => setSettingsForm({ ...settingsForm, moncashNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Official WhatsApp Support</label>
                    <input
                      type="text"
                      value={settingsForm.whatsappNumber}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-white/10 text-xs">
                  <div>
                    <label className="block text-slate-400 mb-1">Cheetah AI Additional Instructions</label>
                    <textarea
                      rows={3}
                      value={aiSettings.aiSystemInstructions}
                      onChange={(e) => setAiSettings({ ...aiSettings, aiSystemInstructions: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 mb-1">Cheetah AI Knowledge Base</label>
                    <textarea
                      rows={3}
                      value={aiSettings.aiKnowledgeBase}
                      onChange={(e) => setAiSettings({ ...aiSettings, aiKnowledgeBase: e.target.value })}
                      className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 bg-[#FFD13E] hover:bg-[#F5C324] text-[#090805] font-bold text-xs rounded-lg cursor-pointer"
                >
                  {savingSettings ? 'Saving...' : 'Save Settings'}
                </button>
              </form>
            </div>
          )}

          {/* ================= AUDIT LOGS ================= */}
          {tab === 'audit' && (
            <div className="rounded-xl bg-[#0D1B2A] border border-white/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0A1628] text-slate-400 uppercase border-b border-white/10">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Admin</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                        No audit entries logged yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">{formatDate(a.createdAt)}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-300">{a.adminEmail}</td>
                        <td className="px-4 py-2.5 font-mono text-[#FFD13E]">{a.action}</td>
                        <td className="px-4 py-2.5 text-slate-200">{a.summary}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* ================= MODAL: MANAGE ORDER ================= */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#0D1B2A] border border-white/15 overflow-hidden">
            <div className="px-5 py-4 bg-[#0A1628] border-b border-white/10 flex justify-between items-center">
              <div>
                <h3 className="text-sm font-bold text-white">Order {selectedOrder.reference}</h3>
                <p className="text-xs text-slate-400">
                  {selectedOrder.productName} · {formatHtg(selectedOrder.totalHtg)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="text-slate-400 hover:text-white text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-[#0A1628] border border-white/10 space-y-1">
                <p>
                  <span className="text-slate-400">Customer:</span>{' '}
                  <span className="text-white">{selectedOrder.customerName} ({selectedOrder.customerEmail})</span>
                </p>
                {selectedOrder.playerUid && (
                  <p>
                    <span className="text-slate-400">Target Player UID:</span>{' '}
                    <span className="font-mono text-[#FFD13E]">
                      {selectedOrder.playerUid}
                      {selectedOrder.playerServer ? ` · Server: ${selectedOrder.playerServer}` : ''}
                    </span>
                  </p>
                )}
                {selectedOrder.deliveryAddress && (
                  <p>
                    <span className="text-slate-400">Delivery Address:</span>{' '}
                    <span className="text-white">{selectedOrder.deliveryAddress}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Order Status</label>
                <select
                  value={editOrderStatus}
                  onChange={(e) => setEditOrderStatus(e.target.value as OrderStatus)}
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
                {editOrderStatus === 'refunded' && selectedOrder.status !== 'refunded' && (
                  <p className="text-amber-300 mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Setting status to Refunded atomically credits {formatHtg(selectedOrder.totalHtg)} back to the customer&rsquo;s wallet.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Fulfillment / Top-up Note (Visible to Customer)</label>
                <input
                  type="text"
                  value={editFulfillment}
                  onChange={(e) => setEditFulfillment(e.target.value)}
                  placeholder="e.g. Diamonds delivered to UID"
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                />
              </div>

              {selectedOrder.orderKind === 'physical' && (
                <div>
                  <label className="block text-slate-400 mb-1">Physical Delivery Status</label>
                  <input
                    type="text"
                    value={editDeliveryStatus}
                    onChange={(e) => setEditDeliveryStatus(e.target.value)}
                    placeholder="e.g. Dispatched via courier"
                    className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-slate-400 mb-1">Admin-Only Internal Notes (Private)</label>
                <textarea
                  rows={2}
                  value={editInternalNotes}
                  onChange={(e) => setEditInternalNotes(e.target.value)}
                  placeholder="Stored strictly in admin_meta subcollection (never visible to customer)"
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="flex-1 py-2 border border-white/15 rounded-lg text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingOrder}
                  onClick={handleSaveOrderUpdate}
                  className="flex-1 py-2 bg-[#FFD13E] text-[#090805] font-bold rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {savingOrder ? 'Saving...' : 'Save Order Update'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: REJECT DEPOSIT ================= */}
      {rejectingDeposit && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectDepositSubmit}
            className="w-full max-w-md p-5 rounded-xl bg-[#0D1B2A] border border-white/15 space-y-4"
          >
            <h3 className="text-sm font-bold text-white">
              Reject Deposit {rejectingDeposit.reference} ({formatHtg(rejectingDeposit.amountHtg)})
            </h3>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Rejection Reason (Sent to Customer) *</label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Payment reference not found on NatCash statement"
                className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-xs text-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRejectingDeposit(null)}
                className="flex-1 py-2 border border-white/15 rounded-lg text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-red-600 text-white font-bold text-xs rounded-lg cursor-pointer"
              >
                Confirm Rejection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: PRODUCT EDITOR (DIGITAL / PHYSICAL) ================= */}
      {(editingProduct || isCreatingProduct) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProductForm}
            className="w-full max-w-lg p-5 rounded-xl bg-[#0D1B2A] border border-white/15 space-y-4 my-8 text-xs"
          >
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold text-white">
                {isCreatingProduct ? 'Add' : 'Edit'} {prodForm.productType === 'digital' ? 'Game Pack' : 'Physical Product'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setIsCreatingProduct(false);
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            {prodForm.productType === 'digital' && (
              <div>
                <label className="block text-slate-400 mb-1">Game Category</label>
                <select
                  value={prodForm.gameId}
                  onChange={(e) => setProdForm({ ...prodForm, gameId: e.target.value })}
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Price (HTG) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={prodForm.priceHtg}
                  onChange={(e) => setProdForm({ ...prodForm, priceHtg: e.target.value })}
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-400 mb-1">Description</label>
              <textarea
                rows={2}
                value={prodForm.description}
                onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 mb-1">Availability</label>
                <select
                  value={prodForm.availabilityStatus}
                  onChange={(e) =>
                    setProdForm({ ...prodForm, availabilityStatus: e.target.value as AvailabilityStatus })
                  }
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                >
                  <option value="available">Available</option>
                  <option value="unavailable">Unavailable</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Sort Order</label>
                <input
                  type="number"
                  value={prodForm.sortOrder}
                  onChange={(e) => setProdForm({ ...prodForm, sortOrder: e.target.value })}
                  className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                />
              </div>
            </div>

            {prodForm.productType === 'physical' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">Stock Quantity</label>
                  <input
                    type="number"
                    min={0}
                    value={prodForm.stockQuantity}
                    onChange={(e) => setProdForm({ ...prodForm, stockQuantity: e.target.value })}
                    className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Delivery Info</label>
                  <input
                    type="text"
                    value={prodForm.deliveryInfo}
                    onChange={(e) => setProdForm({ ...prodForm, deliveryInfo: e.target.value })}
                    className="w-full px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-slate-400 mb-1">Product Image (Upload or URL)</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={prodForm.imageUrl}
                  onChange={(e) => setProdForm({ ...prodForm, imageUrl: e.target.value })}
                  placeholder="/api/files/products/..."
                  className="flex-1 px-3 py-2 bg-[#090805] border border-white/10 rounded-lg text-white"
                />
                <label className="px-3 py-2 bg-white/10 hover:bg-white/15 rounded-lg text-[#FFD13E] font-semibold cursor-pointer flex items-center gap-1">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await handleUploadProductImage(f);
                      if (url) setProdForm((prev) => ({ ...prev, imageUrl: url }));
                    }}
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={prodForm.isFeatured}
                onChange={(e) => setProdForm({ ...prodForm, isFeatured: e.target.checked })}
              />
              <span>Feature on Homepage Popular Products</span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setIsCreatingProduct(false);
                }}
                className="flex-1 py-2 border border-white/15 rounded-lg text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-[#FFD13E] text-[#090805] font-bold rounded-lg cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= MODAL: AUTHENTICATED PRIVATE PROOF VIEWER ================= */}
      {proofViewer.open && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-xl bg-[#0D1B2A] border border-white/15 overflow-hidden">
            <div className="px-5 py-3.5 bg-[#0A1628] border-b border-white/10 flex justify-between items-center">
              <h3 className="text-sm font-bold text-white">{proofViewer.title}</h3>
              <button
                type="button"
                onClick={closeProofViewer}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="p-5 flex flex-col items-center justify-center min-h-[260px]">
              {proofViewer.loading && <p className="text-xs text-slate-400">Loading private proof...</p>}
              {proofViewer.error && <p className="text-xs text-red-400">{proofViewer.error}</p>}
              {proofViewer.url && !proofViewer.isPdf && (
                <img
                  src={proofViewer.url}
                  alt={proofViewer.title}
                  className="max-h-[65vh] rounded-lg border border-white/10 object-contain"
                />
              )}
              {proofViewer.url && proofViewer.isPdf && (
                <div className="text-center space-y-3">
                  <p className="text-xs text-slate-300">PDF payment receipt loaded securely.</p>
                  <a
                    href={proofViewer.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#FFD13E] text-[#090805] font-bold text-xs rounded-lg"
                  >
                    <ExternalLink className="w-4 h-4" />
                    Open PDF Receipt
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
