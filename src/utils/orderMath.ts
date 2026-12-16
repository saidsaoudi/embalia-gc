import {
  ORDER_STATUSES,
  PRODUCT_OPTIONS,
  type ClientSummary,
  type DashboardStats,
  type Order,
  type OrderInput,
  type OrderItem,
  type OrderItemValidationError,
  type OrderProduct,
  type OrderStatus,
  type OrderValidationErrors,
} from '../types/order.js';

function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export function calculateAutoTotal(quantity: number, unitPrice: number): number {
  const safeQty = Number.isFinite(quantity) && quantity > 0 ? quantity : 0;
  const safePrice = Number.isFinite(unitPrice) && unitPrice >= 0 ? unitPrice : 0;
  return roundMoney(safeQty * safePrice);
}

export function calculateOrderTotal(
  quantity: number,
  unitPrice: number,
  isManualTotal = false,
  manualTotal?: number,
): number {
  if (isManualTotal && manualTotal !== undefined && Number.isFinite(manualTotal)) {
    return roundMoney(Math.max(0, manualTotal));
  }
  return calculateAutoTotal(quantity, unitPrice);
}

export function normalizeOrderItems(input: {
  items?: OrderItem[];
  quantity: number;
  unitPrice: number;
}): OrderItem[] {
  if (Array.isArray(input.items) && input.items.length > 0) {
    return input.items.map((item) => ({
      dimensions: String(item.dimensions ?? '').trim(),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    }));
  }
  return [
    {
      dimensions: '',
      quantity: Number(input.quantity),
      unitPrice: Number(input.unitPrice),
    },
  ];
}

export function getOrderItems(order: Pick<Order, 'items' | 'quantity' | 'unitPrice'>): OrderItem[] {
  if (Array.isArray(order.items) && order.items.length > 0) {
    return order.items;
  }
  return [
    {
      dimensions: '',
      quantity: order.quantity,
      unitPrice: order.unitPrice,
    },
  ];
}

export function calculateItemsTotal(items: OrderItem[]): number {
  const sum = items.reduce(
    (acc, item) => acc + calculateAutoTotal(item.quantity, item.unitPrice),
    0,
  );
  return roundMoney(sum);
}

export function calculateItemsTotalQuantity(items: OrderItem[]): number {
  return items.reduce((acc, item) => {
    const q = Number.isFinite(item.quantity) && item.quantity > 0 ? Math.round(item.quantity) : 0;
    return acc + q;
  }, 0);
}

export function calculateOrderTotalFromItems(
  items: OrderItem[],
  isManualTotal = false,
  manualTotal?: number,
): number {
  if (isManualTotal && manualTotal !== undefined && Number.isFinite(manualTotal)) {
    return roundMoney(Math.max(0, manualTotal));
  }
  return calculateItemsTotal(items);
}

export function formatOrderDimensionsSummary(
  order: Pick<Order, 'items' | 'quantity' | 'unitPrice'>,
): string {
  const items = getOrderItems(order);
  const dims = items
    .map((item) => item.dimensions.trim())
    .filter((d) => d.length > 0);
  if (dims.length > 0) {
    return dims.join(' · ');
  }
  return items.length > 1 ? `${items.length} lignes` : '';
}

export function calculateRemainingPayment(total: number, advancePaid: number): number {
  const safeTotal = Number.isFinite(total) && total >= 0 ? total : 0;
  const safeAdvance = Number.isFinite(advancePaid) && advancePaid >= 0 ? advancePaid : 0;
  return roundMoney(Math.max(0, safeTotal - safeAdvance));
}

export function formatCurrencyDH(amount: number): string {
  const rounded = roundMoney(amount);
  const hasDecimals = Math.abs(rounded % 1) > 0.001;
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })
    .format(rounded)
    .replace(/\u202f|\u00a0/g, ' ');
  return `\u2066${formatted} DH\u2069`;
}

export function formatInteger(value: number): string {
  const safe = Number.isFinite(value) ? Math.round(value) : 0;
  return new Intl.NumberFormat('fr-FR')
    .format(safe)
    .replace(/\u202f|\u00a0/g, ' ');
}

export function formatOrderNumber(sequenceNumber: number): string {
  const safe = Math.max(1, Math.floor(sequenceNumber));
  return `#${String(safe).padStart(5, '0')}`;
}

export function formatDateFr(isoDate: string): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

export function buildWhatsAppUrl(phone: string, clientName?: string, orderNumber?: string): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;

  let normalized = digits.replace(/^\+/, '');
  if (normalized.startsWith('0') && normalized.length === 10) {
    normalized = `212${normalized.slice(1)}`;
  } else if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }

  if (normalized.length < 8) return null;

  const text = orderNumber
    ? `Bonjour ${clientName ?? ''}, concernant votre commande Embalia ${orderNumber}.`.trim()
    : `Bonjour ${clientName ?? ''}, Embalia à votre écoute.`.trim();

  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function validateOrderInput(input: OrderInput): {
  valid: boolean;
  errors: OrderValidationErrors;
} {
  const errors: OrderValidationErrors = {};

  if (!input.client || input.client.trim().length < 2) {
    errors.client = 'Le nom du client est requis (minimum 2 caractères).';
  }

  const phoneDigits = (input.phone ?? '').replace(/\D/g, '');
  if (!input.phone || phoneDigits.length < 8) {
    errors.phone = 'Veuillez saisir un numéro WhatsApp valide (au moins 8 chiffres).';
  }

  if (!PRODUCT_OPTIONS.includes(input.product as OrderProduct)) {
    errors.product = 'Veuillez sélectionner un produit valide.';
  }

  const hasExplicitItems = Array.isArray(input.items) && input.items.length > 0;
  const items = normalizeOrderItems(input);
  const itemErrors: OrderItemValidationError[] = [];
  let hasItemError = false;

  for (const item of items) {
    const err: OrderItemValidationError = {};
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      err.quantity = 'La quantité doit être supérieure à 0.';
      hasItemError = true;
    }
    if (!Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
      err.unitPrice = 'Le prix unitaire ne peut pas être négatif.';
      hasItemError = true;
    }
    itemErrors.push(err);
  }

  if (hasItemError) {
    if (hasExplicitItems) {
      errors.items = itemErrors;
    }
    if (itemErrors[0]?.quantity) {
      errors.quantity = itemErrors[0].quantity;
    }
    if (itemErrors[0]?.unitPrice) {
      errors.unitPrice = itemErrors[0].unitPrice;
    }
  }

  const total = calculateOrderTotalFromItems(
    items,
    Boolean(input.isManualTotal),
    input.manualTotal,
  );

  if (input.isManualTotal && (!Number.isFinite(input.manualTotal) || (input.manualTotal ?? -1) < 0)) {
    errors.total = 'Le total manuel doit être un montant positif.';
  }

  if (!Number.isFinite(input.advancePaid) || input.advancePaid < 0) {
    errors.advancePaid = "L'avance payée ne peut pas être négative.";
  } else if (input.advancePaid > total) {
    errors.advancePaid = "L'avance payée ne peut pas dépasser le total de la commande.";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function filterOrders(
  orders: Order[],
  searchQuery: string,
  statusFilter: OrderStatus | 'Tous' = 'Tous',
): Order[] {
  const q = searchQuery.trim().toLowerCase();
  const qDigits = q.replace(/\D/g, '');

  return orders.filter((order) => {
    if (statusFilter !== 'Tous' && order.status !== statusFilter) {
      return false;
    }

    if (!q) return true;

    const matchesClient = order.client.toLowerCase().includes(q);
    const matchesOrderNum = order.orderNumber.toLowerCase().includes(q);
    const matchesPhoneText = order.phone.toLowerCase().includes(q);
    const orderPhoneDigits = order.phone.replace(/\D/g, '');
    const matchesPhoneDigits = qDigits.length > 0 && orderPhoneDigits.includes(qDigits);
    const matchesDimensions = getOrderItems(order).some((item) =>
      item.dimensions.toLowerCase().includes(q),
    );

    return (
      matchesClient ||
      matchesOrderNum ||
      matchesPhoneText ||
      matchesPhoneDigits ||
      matchesDimensions
    );
  });
}

export function computeDashboardStats(orders: Order[]): DashboardStats {
  let pendingCount = 0;
  let productionCount = 0;
  let completedCount = 0;
  let totalSales = 0;
  let totalAdvance = 0;
  let totalRemaining = 0;

  for (const order of orders) {
    if (order.status === 'En attente') pendingCount += 1;
    else if (order.status === 'En production') productionCount += 1;
    else if (order.status === 'Terminée') completedCount += 1;

    if (order.expeditionStatus === 'Delivered') {
      totalSales += order.total;
    }
    totalAdvance += order.advancePaid;
    totalRemaining += order.remainingPayment;
  }

  return {
    totalOrders: orders.length,
    pendingCount,
    productionCount,
    completedCount,
    totalSales: roundMoney(totalSales),
    totalAdvance: roundMoney(totalAdvance),
    totalRemaining: roundMoney(totalRemaining),
  };
}

export function aggregateClients(orders: Order[]): ClientSummary[] {
  const map = new Map<string, ClientSummary>();

  for (const order of orders) {
    const key = `${order.client.trim().toLowerCase()}::${order.phone.replace(/\D/g, '')}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        name: order.client,
        phone: order.phone,
        ordersCount: 1,
        totalSpent: roundMoney(order.total),
        totalRemaining: roundMoney(order.remainingPayment),
        lastOrderDate: order.createdAt,
      });
    } else {
      existing.ordersCount += 1;
      existing.totalSpent = roundMoney(existing.totalSpent + order.total);
      existing.totalRemaining = roundMoney(existing.totalRemaining + order.remainingPayment);
      if (order.createdAt > existing.lastOrderDate) {
        existing.lastOrderDate = order.createdAt;
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => b.totalSpent - a.totalSpent);
}

export function isValidOrderStatus(value: string): value is OrderStatus {
  return ORDER_STATUSES.includes(value as OrderStatus);
}
