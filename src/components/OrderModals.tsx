import { useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  AlertTriangle,
  Check,
  MessageCircle,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ORDER_STATUSES,
  PRODUCT_OPTIONS,
  type Order,
  type OrderInput,
  type OrderItem,
  type OrderProduct,
  type OrderStatus,
  type OrderValidationErrors,
} from '../types/order';
import {
  buildWhatsAppUrl,
  calculateAutoTotal,
  calculateItemsTotalQuantity,
  calculateOrderTotalFromItems,
  calculateRemainingPayment,
  formatCurrencyDH,
  formatDateFr,
  formatInteger,
  getOrderItems,
  validateOrderInput,
} from '../utils/orderMath';

export function OrderDetailsModal({
  order,
  onClose,
  onEdit,
  onDelete,
  onStatusChange,
}: {
  order: Order;
  onClose: () => void;
  onEdit: (order: Order) => void;
  onDelete: (order: Order) => void;
  onStatusChange: (id: number, status: OrderStatus) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const whatsAppUrl = buildWhatsAppUrl(order.phone, order.client, order.orderNumber);
  const orderItems = getOrderItems(order);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E19]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#F0E9DE] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#9E7234] tabular-nums">
              Commande {order.orderNumber}
            </p>
            <h3
              id="details-modal-title"
              className="mt-1 text-xl font-bold text-[#231E19]"
            >
              {order.client}
            </h3>
            <p className="mt-0.5 text-xs text-[#7A6E61]">
              Créée le {formatDateFr(order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer les détails"
            className="rounded-lg p-2 text-[#6F6559] hover:bg-[#F3EDE4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAF8F5] p-4 text-sm">
            <div>
              <span className="block text-xs text-[#7A6E61]">{lang === 'ar' ? 'الهاتف / واتساب' : 'Téléphone / WhatsApp'}</span>
              <span className="mt-0.5 block font-semibold text-[#231E19] tabular-nums">
                {order.phone}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#7A6E61]">{lang === 'ar' ? 'المنتج' : 'Produit'}</span>
              <span className="mt-0.5 block font-semibold text-[#231E19]">
                {order.product}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5] p-3.5">
            <span className="mb-2 block text-xs font-semibold text-[#6E6256]">
              Détails des formats / L&apos;3bar ({orderItems.length})
            </span>
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#E6DDD0] text-[#7A6E61]">
                  <th className="py-1.5 pr-2 font-semibold">L&apos;3bar</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{lang === 'ar' ? 'الكمية' : 'Qté'}</th>
                  <th className="py-1.5 px-2 text-right font-semibold">{lang === 'ar' ? 'سعر الوحدة' : 'Prix unit.'}</th>
                  <th className="py-1.5 pl-2 text-right font-semibold">{lang === 'ar' ? 'المجموع الفرعي' : 'Sous-total'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] text-[#231E19]">
                {orderItems.map((item, idx) => (
                  <tr key={idx}>
                    <td className="py-2 pr-2 font-semibold tabular-nums">
                      {item.dimensions || '—'}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {formatInteger(item.quantity)} pcs
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums">
                      {formatCurrencyDH(item.unitPrice)}
                    </td>
                    <td className="py-2 pl-2 text-right font-bold tabular-nums">
                      {formatCurrencyDH(calculateAutoTotal(item.quantity, item.unitPrice))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-[#EDE1CE] bg-[#FAF4EA] p-4 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-[#4A3F35]">
                {t('orderForm.totalAmount')}{' '}
                {order.isManualTotal && (
                  <span className="text-xs font-medium text-[#8F652A]">
                    (ajusté manuellement)
                  </span>
                )}
              </span>
              <span className="font-bold text-[#231E19] tabular-nums">
                {formatCurrencyDH(order.total)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#4A3F35]">Avance payée</span>
              <span className="font-semibold text-[#247A4B] tabular-nums">
                {formatCurrencyDH(order.advancePaid)}
              </span>
            </div>
            <div className="border-t border-[#E6D8C3] pt-2 flex items-center justify-between">
              <span className="font-semibold text-[#231E19]">{t('orderForm.remainingAmount')}</span>
              <span className="text-lg font-bold text-[#9E7234] tabular-nums">
                {formatCurrencyDH(order.remainingPayment)}
              </span>
            </div>
          </div>

          {order.notes && (
            <div className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5] px-4 py-3 text-sm text-[#4E453B]">
              <span className="block text-xs font-semibold text-[#7A6E61]">Notes</span>
              <p className="mt-1">{order.notes}</p>
            </div>
          )}

          <div>
            <span className="mb-2 block text-xs font-semibold text-[#6E6256]">
              {lang === 'ar' ? 'حالة الإنتاج' : 'Statut de production'}
            </span>
            <div className="grid grid-cols-3 gap-2">
              {ORDER_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onStatusChange(order.id, st)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    order.status === st
                      ? 'border-[#A57A3B] bg-[#A57A3B] text-white'
                      : 'border-[#E6DDD0] bg-[#FAF8F5] text-[#4E453B] hover:bg-[#EFE7DA]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0E9DE] pt-4">
          <div className="flex items-center gap-2">
            {whatsAppUrl && (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25A249] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E873C]"
              >
                <MessageCircle className="h-4 w-4" />
                <span>WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1D7C7] bg-white px-3 py-2 text-xs font-semibold text-[#4E453B] hover:bg-[#FAF6EF]"
            >
              <Printer className="h-4 w-4" />
              <span>{lang === 'ar' ? 'طباعة' : 'Imprimer'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(order);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0C8C3] bg-white px-3 py-2 text-xs font-semibold text-[#B93829] hover:bg-[#FCECE9]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t('common.delete')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(order);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57A3B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8E672F]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Modifier</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EditDraftItem {
  dimensions: string;
  quantity: string;
  unitPrice: string;
}

export function EditOrderModal({
  order,
  onClose,
  onSave,
}: {
  order: Order;
  onClose: () => void;
  onSave: (id: number, input: OrderInput) => Promise<void>;
}) {
  const { t, lang } = useI18n();
  const [client, setClient] = useState(order.client);
  const [phone, setPhone] = useState(order.phone);
  const [product, setProduct] = useState<OrderProduct>(order.product);
  const [items, setItems] = useState<EditDraftItem[]>(() =>
    getOrderItems(order).map((item) => ({
      dimensions: item.dimensions,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
    })),
  );
  const [isManualTotal, setIsManualTotal] = useState(order.isManualTotal);
  const [manualTotalInput, setManualTotalInput] = useState(String(order.total));
  const [advancePaid, setAdvancePaid] = useState(String(order.advancePaid));
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [notes, setNotes] = useState(order.notes);
  const [errors, setErrors] = useState<OrderValidationErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const numericItems: OrderItem[] = items.map((row) => ({
    dimensions: row.dimensions.trim(),
    quantity: Number(row.quantity) || 0,
    unitPrice: Number(row.unitPrice) || 0,
  }));

  const effectiveTotal = calculateOrderTotalFromItems(
    numericItems,
    isManualTotal,
    Number(manualTotalInput) || 0,
  );
  const remaining = calculateRemainingPayment(
    effectiveTotal,
    Number(advancePaid) || 0,
  );

  const handleAddItem = () => {
    const lastPrice = items[items.length - 1]?.unitPrice ?? String(order.unitPrice);
    setItems((prev) => [
      ...prev,
      { dimensions: '', quantity: '500', unitPrice: lastPrice },
    ]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  };

  const handleUpdateItem = (index: number, patch: Partial<EditDraftItem>) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);

    const parsedItems: OrderItem[] = items.map((row) => ({
      dimensions: row.dimensions.trim(),
      quantity: Number(row.quantity),
      unitPrice: Number(row.unitPrice),
    }));

    const payload: OrderInput = {
      client,
      phone,
      product,
      quantity: calculateItemsTotalQuantity(parsedItems),
      unitPrice: parsedItems[0]?.unitPrice ?? 0,
      items: parsedItems,
      isManualTotal,
      manualTotal: isManualTotal ? Number(manualTotalInput) : undefined,
      advancePaid: Number(advancePaid) || 0,
      status,
      notes,
    };

    const validation = validateOrderInput(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setIsSaving(true);
    try {
      await onSave(order.id, payload);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Impossible de modifier la commande.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E19]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#F0E9DE] pb-4">
          <div>
            <p className="text-xs font-semibold text-[#9E7234] tabular-nums">
              {order.orderNumber}
            </p>
            <h3
              id="edit-modal-title"
              className="text-lg font-bold text-[#231E19]"
            >
              {t('orderForm.editTitle')}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre de modification"
            className="rounded-lg p-2 text-[#6F6559] hover:bg-[#F3EDE4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="edit-client"
              className="mb-1 block text-xs font-semibold text-[#3C332B]"
            >
              Client
            </label>
            <input
              id="edit-client"
              type="text"
              value={client}
              onChange={(e) => setClient(e.target.value)}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
            />
            {errors.client && (
              <p className="mt-1 text-xs font-medium text-[#C94435]">{errors.client}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-phone"
                className="mb-1 block text-xs font-semibold text-[#3C332B]"
              >
                {lang === 'ar' ? 'الهاتف / واتساب' : 'Téléphone / WhatsApp'}
              </label>
              <input
                id="edit-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              />
              {errors.phone && (
                <p className="mt-1 text-xs font-medium text-[#C94435]">{errors.phone}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-product"
                className="mb-1 block text-xs font-semibold text-[#3C332B]"
              >
                Produit
              </label>
              <select
                id="edit-product"
                value={product}
                onChange={(e) => setProduct(e.target.value as OrderProduct)}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              >
                {PRODUCT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Lignes Dimensions (L'3bar), Quantité, Prix unitaire */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#3C332B]">
                Dimensions (L&apos;3bar), Quantité &amp; Prix unitaire
              </span>
              <button
                type="button"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1 rounded-lg border border-[#DCCBB2] bg-[#FAF4EA] px-2.5 py-1 text-xs font-semibold text-[#8A6229] hover:bg-[#F3E9D8] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Ajouter</span>
              </button>
            </div>

            <div className="space-y-2">
              {items.map((row, idx) => {
                const rowError = errors.items?.[idx];
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5] p-3 space-y-2"
                  >
                    {items.length > 1 && (
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#7A6E61]">
                        <span>Format #{idx + 1}</span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          aria-label={`{t('common.delete')} le format ${idx + 1}`}
                          className="rounded-md p-1 text-[#7D6E5D] hover:bg-[#FCECE9] hover:text-[#B93829] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label
                          htmlFor={`edit-dim-${idx}`}
                          className="mb-1 block text-[11px] font-semibold text-[#3C332B]"
                        >
                          L&apos;3bar
                        </label>
                        <input
                          id={`edit-dim-${idx}`}
                          type="text"
                          value={row.dimensions}
                          onChange={(e) =>
                            handleUpdateItem(idx, { dimensions: e.target.value })
                          }
                          placeholder="29/22"
                          className="w-full rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-2 text-xs text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={idx === 0 ? 'edit-qty' : `edit-qty-${idx}`}
                          className="mb-1 block text-[11px] font-semibold text-[#3C332B]"
                        >
                          Quantité
                        </label>
                        <input
                          id={idx === 0 ? 'edit-qty' : `edit-qty-${idx}`}
                          type="number"
                          min={1}
                          value={row.quantity}
                          onChange={(e) =>
                            handleUpdateItem(idx, { quantity: e.target.value })
                          }
                          className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none ${
                            rowError?.quantity ? 'border-[#C94435]' : 'border-[#E6DDD0]'
                          }`}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={idx === 0 ? 'edit-unit-price' : `edit-unit-price-${idx}`}
                          className="mb-1 block text-[11px] font-semibold text-[#3C332B]"
                        >
                          Prix (DH)
                        </label>
                        <input
                          id={idx === 0 ? 'edit-unit-price' : `edit-unit-price-${idx}`}
                          type="number"
                          min={0}
                          step="0.01"
                          value={row.unitPrice}
                          onChange={(e) =>
                            handleUpdateItem(idx, { unitPrice: e.target.value })
                          }
                          className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none ${
                            rowError?.unitPrice ? 'border-[#C94435]' : 'border-[#E6DDD0]'
                          }`}
                        />
                      </div>
                    </div>
                    {(rowError?.quantity || rowError?.unitPrice) && (
                      <p className="text-xs font-medium text-[#C94435]">
                        {rowError.quantity ?? rowError.unitPrice}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-status"
                className="mb-1 block text-xs font-semibold text-[#3C332B]"
              >
                Statut
              </label>
              <select
                id="edit-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="edit-notes"
                className="mb-1 block text-xs font-semibold text-[#3C332B]"
              >
                Notes
              </label>
              <input
                id="edit-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#EDE1CE] bg-[#FAF4EA] p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-medium text-[#4A3F35]">{t('orderForm.totalAmount')}</span>
                <button
                  type="button"
                  onClick={() => {
                    if (!isManualTotal) {
                      setManualTotalInput(String(effectiveTotal));
                    }
                    setIsManualTotal(!isManualTotal);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DCCBB2] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#8A6229]"
                >
                  {isManualTotal ? (
                    <>
                      <RotateCcw className="h-3 w-3" />
                      <span>Auto</span>
                    </>
                  ) : (
                    <span>Ajuster</span>
                  )}
                </button>
              </div>
              {isManualTotal ? (
                <input
                  aria-label="Total ajusté manuellement (DH)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualTotalInput}
                  onChange={(e) => setManualTotalInput(e.target.value)}
                  className="w-28 rounded-lg border border-[#A57A3B] bg-white px-2.5 py-1 text-right font-bold tabular-nums"
                />
              ) : (
                <span className="font-bold text-[#231E19] tabular-nums">
                  {formatCurrencyDH(effectiveTotal)}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between">
              <label htmlFor="edit-advance" className="font-medium text-[#4A3F35]">
                {t('orderForm.paidAmount')}
              </label>
              <input
                id="edit-advance"
                type="number"
                min={0}
                step="0.01"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(e.target.value)}
                className="w-28 rounded-lg border border-[#E0D2BE] bg-white px-2.5 py-1 text-right font-semibold tabular-nums"
              />
            </div>
            {errors.advancePaid && (
              <p className="text-xs font-medium text-[#C94435]">{errors.advancePaid}</p>
            )}

            <div className="border-t border-[#E6D8C3] pt-2 flex items-center justify-between">
              <span className="font-semibold text-[#231E19]">{t('orderForm.remainingAmount')}</span>
              <span className="text-lg font-bold text-[#9E7234] tabular-nums">
                {formatCurrencyDH(remaining)}
              </span>
            </div>
          </div>

          {saveError && (
            <p className="rounded-xl bg-[#FDF2F0] px-3 py-2 text-xs font-medium text-[#A93529]">
              {saveError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#E1D7C7] bg-white px-4 py-2.5 text-sm font-semibold text-[#4E453B] hover:bg-[#FAF6EF]"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#A57A3B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8E672F] disabled:opacity-65"
            >
              <Check className="h-4 w-4" />
              <span>{isSaving ? t('common.loading') : t('common.save')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function DeleteOrderModal({
  order,
  onClose,
  onConfirm,
}: {
  order: Order;
  onClose: () => void;
  onConfirm: (id: number) => Promise<void>;
}) {
  const { t } = useI18n();
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirm = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await onConfirm(order.id);
      onClose();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Impossible de supprimer la commande.',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#231E19]/45 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCECE9] text-[#B93829]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3
              id="delete-modal-title"
              className="text-lg font-bold text-[#231E19]"
            >
              {t('common.delete')} la commande {order.orderNumber} ?
            </h3>
            <p className="mt-1 text-sm text-[#6E6256]">
              Vous êtes sur le point de supprimer définitivement la commande de{' '}
              <strong className="text-[#231E19]">{order.client}</strong> (
              {formatCurrencyDH(order.total)}). Cette action est irréversible.
            </p>
          </div>
        </div>

        {deleteError && (
          <p
            role="alert"
            className="mt-4 rounded-xl bg-[#FDF2F0] px-3 py-2 text-xs font-medium text-[#A93529]"
          >
            {deleteError}
          </p>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-xl border border-[#E1D7C7] bg-white px-4 py-2 text-sm font-semibold text-[#4E453B] hover:bg-[#FAF6EF]"
          >
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#B93829] px-4 py-2 text-sm font-semibold text-white hover:bg-[#9E2D20] disabled:opacity-65"
          >
            <Trash2 className="h-4 w-4" />
            <span>{isDeleting ? t('common.loading') : t('common.delete')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
