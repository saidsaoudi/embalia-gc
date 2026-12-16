import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateClients,
  buildWhatsAppUrl,
  calculateAutoTotal,
  calculateItemsTotal,
  calculateItemsTotalQuantity,
  calculateOrderTotal,
  calculateOrderTotalFromItems,
  calculateRemainingPayment,
  computeDashboardStats,
  filterOrders,
  formatCurrencyDH,
  formatOrderDimensionsSummary,
  formatOrderNumber,
  validateOrderInput,
} from './orderMath';
import type { Order } from '../types/order';

const sampleOrders: Order[] = [
  {
    id: 1,
    orderNumber: '#00125',
    client: 'Boutique Wijdane',
    phone: '06 12 34 56 78',
    product: 'Sachets notice',
    quantity: 500,
    unitPrice: 3,
    total: 1500,
    isManualTotal: false,
    advancePaid: 500,
    remainingPayment: 1000,
    status: 'En attente',
    expeditionStatus: 'Pending',
    notes: '',
    createdAt: '2026-12-13T10:00:00.000Z',
    updatedAt: '2026-12-13T10:00:00.000Z',
  },
  {
    id: 2,
    orderNumber: '#00124',
    client: 'Alvia',
    phone: '06 55 44 33 22',
    product: 'Sachets E-Commerce',
    quantity: 1000,
    unitPrice: 2.5,
    total: 2500,
    isManualTotal: false,
    advancePaid: 1500,
    remainingPayment: 1000,
    status: 'En production',
    expeditionStatus: 'Pending',
    notes: '',
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  },
  {
    id: 3,
    orderNumber: '#00123',
    client: 'Parfum Luxe',
    phone: '+212 6 98 76 54 32',
    product: 'Boîte',
    quantity: 300,
    unitPrice: 4,
    total: 1200,
    isManualTotal: false,
    advancePaid: 1200,
    remainingPayment: 0,
    status: 'Terminée',
    expeditionStatus: 'Delivered',
    notes: '',
    createdAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
  },
];

test('calculateAutoTotal and manual override calculation', () => {
  assert.equal(calculateAutoTotal(500, 3), 1500);
  assert.equal(calculateAutoTotal(300, 2.55), 765);
  assert.equal(calculateOrderTotal(500, 3, false), 1500);
  assert.equal(calculateOrderTotal(500, 3, true, 1350), 1350);
  assert.equal(calculateOrderTotal(500, 3, true, -20), 0);
});

test('calculateRemainingPayment computes Total - Avance payée', () => {
  assert.equal(calculateRemainingPayment(1500, 500), 1000);
  assert.equal(calculateRemainingPayment(1200, 1200), 0);
  assert.equal(calculateRemainingPayment(1000, 1500), 0);
});

test('validateOrderInput enforces required fields and overpayment bounds', () => {
  const invalid = validateOrderInput({
    client: '',
    phone: '123',
    product: 'Sachets notice',
    quantity: 0,
    unitPrice: -5,
    advancePaid: 100,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.client);
  assert.ok(invalid.errors.phone);
  assert.ok(invalid.errors.quantity);
  assert.ok(invalid.errors.unitPrice);
  assert.ok(invalid.errors.advancePaid);

  const valid = validateOrderInput({
    client: 'Boutique Wijdane',
    phone: '06 12 34 56 78',
    product: 'Sachets notice',
    quantity: 500,
    unitPrice: 3,
    advancePaid: 500,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('filterOrders matches client name, spaced phone digits, and status', () => {
  assert.equal(filterOrders(sampleOrders, 'wijdane').length, 1);
  assert.equal(filterOrders(sampleOrders, '0612345678').length, 1);
  assert.equal(filterOrders(sampleOrders, '55 44').length, 1);
  assert.equal(filterOrders(sampleOrders, '', 'En production').length, 1);
  assert.equal(filterOrders(sampleOrders, 'Parfum', 'En attente').length, 0);
});

test('computeDashboardStats aggregates counts and DH totals accurately', () => {
  const stats = computeDashboardStats(sampleOrders);
  assert.equal(stats.totalOrders, 3);
  assert.equal(stats.pendingCount, 1);
  assert.equal(stats.productionCount, 1);
  assert.equal(stats.completedCount, 1);
  assert.equal(stats.totalSales, 5200);
  assert.equal(stats.totalAdvance, 3200);
  assert.equal(stats.totalRemaining, 2000);
});

test('formatting and WhatsApp URL helpers', () => {
  assert.equal(formatOrderNumber(125), '#00125');
  assert.equal(formatCurrencyDH(1500), '1 500 DH');
  assert.equal(
    buildWhatsAppUrl('06 12 34 56 78', 'Boutique Wijdane', '#00125')?.startsWith(
      'https://wa.me/212612345678?text=',
    ),
    true,
  );
});

test('aggregateClients summarizes repeat clients', () => {
  const clients = aggregateClients([
    ...sampleOrders,
    {
      ...sampleOrders[0],
      id: 4,
      orderNumber: '#00126',
      total: 800,
      advancePaid: 800,
      remainingPayment: 0,
    },
  ]);
  assert.equal(clients.length, 3);
  const wijdane = clients.find((c) => c.name === 'Boutique Wijdane');
  assert.equal(wijdane?.ordersCount, 2);
  assert.equal(wijdane?.totalSpent, 2300);
});

test('multi-line items with dimensions (l3bar) sum quantity and total correctly', () => {
  const items = [
    { dimensions: '29/22', quantity: 500, unitPrice: 3 },
    { dimensions: '50/40/10', quantity: 200, unitPrice: 5.5 },
    { dimensions: '35/25/8', quantity: 100, unitPrice: 4 },
  ];

  assert.equal(calculateItemsTotalQuantity(items), 800);
  assert.equal(calculateItemsTotal(items), 3000);
  assert.equal(calculateOrderTotalFromItems(items, false), 3000);
  assert.equal(calculateOrderTotalFromItems(items, true, 2850), 2850);

  const summary = formatOrderDimensionsSummary({
    items,
    quantity: 800,
    unitPrice: 3.75,
  });
  assert.equal(summary, '29/22 · 50/40/10 · 35/25/8');

  const invalidMulti = validateOrderInput({
    client: 'Atelier Atlas',
    phone: '06 11 22 33 44',
    product: 'Sachets notice',
    quantity: 500,
    unitPrice: 3,
    items: [
      { dimensions: '29/22', quantity: 500, unitPrice: 3 },
      { dimensions: '50/40/10', quantity: 0, unitPrice: 4 },
    ],
    advancePaid: 100,
  });
  assert.equal(invalidMulti.valid, false);
  assert.ok(invalidMulti.errors.items?.[1]?.quantity);
});
