export const PRODUCT_OPTIONS = [
  'Sachets notice',
  'Sachets E-Commerce',
  'Boîte',
  'Autre',
] as const;

export type OrderProduct = (typeof PRODUCT_OPTIONS)[number];

export const ORDER_STATUSES = [
  'En attente',
  'En production',
  'Terminée',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const EXPEDITION_STATUSES = [
  'Pending',
  'Delivered',
  'Returned',
] as const;

export type ExpeditionStatus = (typeof EXPEDITION_STATUSES)[number];

export interface OrderItem {
  dimensions: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  client: string;
  phone: string;
  product: OrderProduct;
  quantity: number;
  unitPrice: number;
  items?: OrderItem[];
  total: number;
  isManualTotal: boolean;
  advancePaid: number;
  remainingPayment: number;
  status: OrderStatus;
  expeditionStatus: ExpeditionStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderInput {
  client: string;
  phone: string;
  product: OrderProduct;
  quantity: number;
  unitPrice: number;
  items?: OrderItem[];
  isManualTotal?: boolean;
  manualTotal?: number;
  advancePaid: number;
  status?: OrderStatus;
  expeditionStatus?: ExpeditionStatus;
  notes?: string;
}

export interface DashboardStats {
  totalOrders: number;
  pendingCount: number;
  productionCount: number;
  completedCount: number;
  totalSales: number;
  totalAdvance: number;
  totalRemaining: number;
}

export interface ClientSummary {
  name: string;
  phone: string;
  ordersCount: number;
  totalSpent: number;
  totalRemaining: number;
  lastOrderDate: string;
}

export interface OrderItemValidationError {
  dimensions?: string;
  quantity?: string;
  unitPrice?: string;
}

export interface OrderValidationErrors {
  client?: string;
  phone?: string;
  product?: string;
  quantity?: string;
  unitPrice?: string;
  items?: OrderItemValidationError[];
  total?: string;
  advancePaid?: string;
}

export interface BusinessSettings {
  companyName: string;
  tagline: string;
  city: string;
  phone: string;
  instagram?: string;
  facebook?: string;
  tiktok?: string;
  logoUrl?: string;
  defaultPrices: Record<OrderProduct, number>;
}

export const USER_ROLES = ['Admin', 'Gestionnaire', 'Production'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface BackofficeUser {
  id: number;
  fullName: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface UserCreateInput {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  isActive?: boolean;
}

export interface UserUpdateInput {
  fullName: string;
  email: string;
  password?: string;
  role: UserRole;
  isActive: boolean;
}

export interface UserValidationErrors {
  fullName?: string;
  email?: string;
  password?: string;
  role?: string;
}

