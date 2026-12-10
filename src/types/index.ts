export type Language = 'ht' | 'fr' | 'en' | 'es';

export type UserRole = 'customer' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended';

export type AvailabilityStatus = 'available' | 'unavailable' | 'suspended';
export type ProductType = 'digital' | 'physical';
export type PaymentMethod = 'wallet' | 'natcash' | 'moncash' | 'kobara';

export type DepositStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'pending'
  | 'awaiting_payment'
  | 'payment_verification'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'refunded';

export type WalletTxType = 'deposit' | 'order_payment' | 'refund' | 'admin_adjustment';

export interface UserRecord {
  uid: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  photoUrl?: string;
  preferredLanguage: Language;
  notifyEmail: boolean;
  notifyOrders: boolean;
  notifyPromotions: boolean;
  createdAt?: any;
  updatedAt?: any;
}

export interface Category {
  id: string;
  slug: string;
  type: 'game' | 'shopping';
  name: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Game {
  id: string;
  slug: string;
  name: string;
  currencyLabel: string;
  tagline?: string;
  artworkUrl?: string;
  accentStyle?: string;
  requiresServer: boolean;
  uidLabel: string;
  uidPlaceholder?: string;
  serverLabel?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface Product {
  id: string;
  gameId?: string;
  categoryId: string;
  productType: ProductType;
  name: string;
  description?: string;
  priceHtg: number;
  imageUrl?: string;
  availabilityStatus: AvailabilityStatus;
  stockQuantity?: number;
  deliveryInfo?: string;
  isFeatured?: boolean;
  isActive: boolean;
  sortOrder: number;
  updatedAt?: any;
}

export interface Promotion {
  id: string;
  title: string;
  description?: string;
  code?: string;
  discountType: 'percent' | 'fixed_htg';
  discountValue: number;
  eligibleGameId?: string;
  startsAt?: string;
  endsAt?: string;
  isActive: boolean;
  createdAt?: any;
}

export interface WalletAccount {
  userId: string;
  balanceHtg: number;
  currency: 'HTG';
  lastOrderId?: string;
  updatedAt?: any;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: WalletTxType;
  amountHtg: number;
  balanceBefore: number;
  balanceAfter: number;
  reference: string;
  relatedOrderId?: string;
  relatedDepositId?: string;
  note?: string;
  createdAt?: any;
}

export interface DepositRecord {
  id: string;
  reference: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  method: 'natcash' | 'moncash' | 'kobara';
  amountHtg: number;
  txReference: string;
  proofUrl?: string;
  status: DepositStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface OrderRecord {
  id: string;
  reference: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  orderKind: ProductType;
  gameId?: string;
  gameName?: string;
  productId: string;
  productName: string;
  quantity: number;
  playerUid?: string;
  playerServer?: string;
  deliveryAddress?: string;
  paymentMethod: PaymentMethod;
  paymentReference?: string;
  proofUrl?: string;
  subtotalHtg: number;
  discountHtg: number;
  totalHtg: number;
  promoId?: string;
  promoCode?: string;
  status: OrderStatus;
  fulfillmentInfo?: string;
  deliveryStatus?: string;
  expiresAtMs?: number;
  createdAt?: any;
  updatedAt?: any;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  audience: 'customer' | 'admin';
  type: string;
  title: string;
  body: string;
  linkRef?: string;
  isRead: boolean;
  createdAt?: any;
}

export interface NotificationLogRecord {
  id: string;
  channel: 'email' | 'telegram' | 'in_app';
  recipient: string;
  eventType: string;
  language?: Language;
  status: 'queued' | 'sent' | 'failed' | 'not_configured';
  errorMessage?: string;
  retryCount?: number;
  createdAt?: any;
}

export interface SupportConversation {
  id: string;
  userId: string;
  customerName?: string;
  customerEmail?: string;
  subject: string;
  orderReference?: string;
  language: Language;
  channel: 'web' | 'whatsapp' | 'telegram' | 'ai_escalation';
  status: 'open' | 'escalated' | 'resolved';
  assignedAdminId?: string;
  lastMessagePreview?: string;
  createdAt?: any;
  updatedAt?: any;
}

export interface SupportMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole: 'customer' | 'admin' | 'ai';
  senderName?: string;
  body: string;
  createdAt?: any;
}

export interface AiConversationRecord {
  id: string;
  userId: string;
  sessionId: string;
  language: Language;
  userMessage: string;
  assistantReply: string;
  escalated: boolean;
  createdAt?: any;
}

export interface AuditLogRecord {
  id: string;
  adminUid: string;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: any;
}

export interface PublicSettings {
  scope: 'public';
  businessName: string;
  slogan: string;
  recipientName: string;
  natcashNumber: string;
  moncashNumber: string;
  whatsappNumber: string;
  supportEmail: string;
  updatedAt?: any;
}

export interface AdminAiSettings {
  scope: 'admin';
  aiSystemInstructions: string;
  aiKnowledgeBase: string;
  updatedAt?: any;
}

export interface IntegrationStatus {
  gemini: { configured: boolean; model: string };
  kobara: { configured: boolean; mode: string; hasWebhookSecret: boolean; baseUrlSet: boolean };
  telegram: { configured: boolean; hasWebhookSecret: boolean; hasAdminChatId: boolean };
  email: { configured: boolean; provider: 'resend' | 'smtp' | 'none'; from: string };
}

export type AppPage =
  | 'home'
  | 'games'
  | 'game-detail'
  | 'shopping'
  | 'wallet'
  | 'orders'
  | 'promotions'
  | 'support'
  | 'account'
  | 'admin';
