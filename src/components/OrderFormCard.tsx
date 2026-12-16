import { useEffect, useState, type FormEvent } from 'react';
import { useI18n } from '../i18n/I18nContext';
import {
  Check,
  MessageCircle,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Ruler,
  Tag,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import {
  ORDER_STATUSES,
  PRODUCT_OPTIONS,
  type OrderInput,
  type OrderItem,
  type OrderProduct,
  type OrderStatus,
  type OrderValidationErrors,
} from '../types/order';
import {
  buildWhatsAppUrl,
  calculateAutoTotal,
  calculateItemsTotal,
  calculateItemsTotalQuantity,
  calculateOrderTotalFromItems,
  calculateRemainingPayment,
  formatCurrencyDH,
  validateOrderInput,
} from '../utils/orderMath';

interface OrderFormCardProps {
  defaultPrices: Record<OrderProduct, number>;
  onCreateOrder: (input: OrderInput) => Promise<void>;
  isSubmitting: boolean;
}

interface DraftOrderItem {
  dimensions: string;
  quantity: string;
  unitPrice: string;
  priceTouched: boolean;
}

function createDefaultDraftItem(unitPrice: number): DraftOrderItem {
  return {
    dimensions: '',
    quantity: '500',
    unitPrice: String(unitPrice),
    priceTouched: false,
  };
}

export function OrderFormCard({
  defaultPrices,
  onCreateOrder,
  isSubmitting,
}: OrderFormCardProps) {
  const { t } = useI18n();
  const [client, setClient] = useState('');
  const [phone, setPhone] = useState('');
  const [product, setProduct] = useState<OrderProduct>('Sachets notice');
  const [items, setItems] = useState<DraftOrderItem[]>(() => [
    createDefaultDraftItem(defaultPrices['Sachets notice'] ?? 3),
  ]);
  const [isManualTotal, setIsManualTotal] = useState(false);
  const [manualTotalInput, setManualTotalInput] = useState<string>('1500');
  const [advancePaid, setAdvancePaid] = useState<string>('0');
  const [status, setStatus] = useState<OrderStatus>('En attente');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<OrderValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    const suggested = defaultPrices[product];
    if (suggested === undefined) return;
    setItems((prev) =>
      prev.map((row) =>
        row.priceTouched ? row : { ...row, unitPrice: String(suggested) },
      ),
    );
  }, [defaultPrices, product]);

  const numericItems: OrderItem[] = items.map((row) => ({
    dimensions: row.dimensions.trim(),
    quantity: Number(row.quantity) || 0,
    unitPrice: Number(row.unitPrice) || 0,
  }));

  const numericManualTotal = Number(manualTotalInput) || 0;
  const numericAdvance = Number(advancePaid) || 0;

  const autoTotal = calculateItemsTotal(numericItems);
  const totalQuantity = calculateItemsTotalQuantity(numericItems);
  const effectiveTotal = calculateOrderTotalFromItems(
    numericItems,
    isManualTotal,
    numericManualTotal,
  );
  const remainingPayment = calculateRemainingPayment(
    effectiveTotal,
    numericAdvance,
  );

  const whatsAppUrl = buildWhatsAppUrl(phone, client);

  const handleProductChange = (nextProduct: OrderProduct) => {
    setProduct(nextProduct);
    const suggested = defaultPrices[nextProduct];
    if (suggested !== undefined) {
      setItems((prev) =>
        prev.map((row) =>
          row.priceTouched ? row : { ...row, unitPrice: String(suggested) },
        ),
      );
    }
  };

  const handleAddItem = () => {
    const suggested = defaultPrices[product] ?? 3;
    setItems((prev) => [...prev, createDefaultDraftItem(suggested)]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, idx) => idx !== index);
    });
    setErrors((prev) => ({
      ...prev,
      items: prev.items?.filter((_, idx) => idx !== index),
    }));
  };

  const handleUpdateItem = (
    index: number,
    patch: Partial<DraftOrderItem>,
  ) => {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
    if (errors.items?.[index] || errors.quantity || errors.unitPrice) {
      setErrors((prev) => ({
        ...prev,
        quantity: undefined,
        unitPrice: undefined,
        items: prev.items?.map((err, idx) => (idx === index ? {} : err)),
      }));
    }
  };

  const toggleManualTotal = () => {
    if (!isManualTotal) {
      setManualTotalInput(String(autoTotal));
      setIsManualTotal(true);
    } else {
      setIsManualTotal(false);
    }
    setErrors((prev) => ({ ...prev, total: undefined }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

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
    try {
      await onCreateOrder(payload);
      setClient('');
      setPhone('');
      setProduct('Sachets notice');
      setItems([createDefaultDraftItem(defaultPrices['Sachets notice'] ?? 3)]);
      setIsManualTotal(false);
      setManualTotalInput('1500');
      setAdvancePaid('0');
      setStatus('En attente');
      setNotes('');
      setSuccessMessage('Commande enregistrée avec succès.');
      window.setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer la commande.",
      );
    }
  };

  return (
    <section
      aria-labelledby="new-order-heading"
      className="rounded-2xl border border-[#EAE2D6] bg-white p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#A57A3B] text-white">
          <Plus className="h-4 w-4 stroke-[2.5]" />
        </span>
        <h2
          id="new-order-heading"
          className="text-[18px] font-bold tracking-tight text-[#231E19]"
        >
          {t('orderForm.newTitle')}
        </h2>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div>
          <label
            htmlFor="order-client"
            className="mb-1.5 flex items-center gap-2 text-[13.5px] font-semibold text-[#3C332B]"
          >
            <User className="h-4 w-4 text-[#7D6E5D]" />
            <span>Client</span>
          </label>
          <input
            id="order-client"
            type="text"
            value={client}
            onChange={(e) => {
              setClient(e.target.value);
              if (errors.client) setErrors((prev) => ({ ...prev, client: undefined }));
            }}
            placeholder="Ex : Boutique Wijdane"
            required
            className={`w-full rounded-xl border bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none ${
              errors.client ? 'border-[#C94435]' : 'border-[#E6DDD0]'
            }`}
          />
          {errors.client && (
            <p className="mt-1 text-xs font-medium text-[#C94435]">{errors.client}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="order-phone"
            className="mb-1.5 flex items-center gap-2 text-[13.5px] font-semibold text-[#3C332B]"
          >
            <Phone className="h-4 w-4 text-[#7D6E5D]" />
            <span>{t('orderForm.clientPhone')}</span>
          </label>
          <div className="relative flex items-center">
            <input
              id="order-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              placeholder="06 12 34 56 78"
              required
              className={`w-full rounded-xl border bg-[#FAF8F5] py-2.5 pl-3.5 pr-11 text-sm text-[#231E19] tabular-nums placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none ${
                errors.phone ? 'border-[#C94435]' : 'border-[#E6DDD0]'
              }`}
            />
            {whatsAppUrl ? (
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                title="Contacter sur WhatsApp"
                aria-label="Contacter sur WhatsApp"
                className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#25A249] text-white transition-colors hover:bg-[#1E873C]"
              >
                <MessageCircle className="h-4 w-4" />
              </a>
            ) : (
              <span
                aria-hidden="true"
                className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-[#25A249]/20 text-[#25A249]"
              >
                <MessageCircle className="h-4 w-4" />
              </span>
            )}
          </div>
          {errors.phone && (
            <p className="mt-1 text-xs font-medium text-[#C94435]">{errors.phone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="order-product"
            className="mb-1.5 flex items-center gap-2 text-[13.5px] font-semibold text-[#3C332B]"
          >
            <Package className="h-4 w-4 text-[#7D6E5D]" />
            <span>{t('orderForm.product')}</span>
          </label>
          <select
            id="order-product"
            value={product}
            onChange={(e) => handleProductChange(e.target.value as OrderProduct)}
            className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3.5 py-2.5 text-sm font-medium text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
          >
            {PRODUCT_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        {/* Lignes Dimensions (L'3bar), Quantité & Prix unitaire */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-[#3C332B]">
              Dimensions (L&apos;3bar), Quantité &amp; Prix
            </span>
            <button
              type="button"
              onClick={handleAddItem}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DCCBB2] bg-[#FAF4EA] px-2.5 py-1 text-xs font-semibold text-[#8A6229] transition-colors hover:bg-[#F3E9D8] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Ajouter</span>
            </button>
          </div>

          <div className="space-y-2">
            {items.map((row, idx) => {
              const rowError = errors.items?.[idx];
              const rowTotal = calculateAutoTotal(
                Number(row.quantity) || 0,
                Number(row.unitPrice) || 0,
              );
              const dimInputId = idx === 0 ? 'order-dimensions' : `order-dimensions-${idx}`;
              const qtyInputId = idx === 0 ? 'order-quantity' : `order-quantity-${idx}`;
              const priceInputId = idx === 0 ? 'order-unit-price' : `order-unit-price-${idx}`;

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[#EAE2D6] bg-[#FAF8F5]/75 p-2.5 space-y-2"
                >
                  {items.length > 1 && (
                    <div className="flex items-center justify-between text-[11px] font-semibold text-[#7A6E61]">
                      <span>
                        Format #{idx + 1} ·{' '}
                        <span className="text-[#8F652A] tabular-nums">
                          {formatCurrencyDH(rowTotal)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        aria-label={`Supprimer la ligne ${idx + 1}`}
                        className="rounded-md p-1 text-[#7D6E5D] hover:bg-[#FCECE9] hover:text-[#B93829] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-[1.1fr_0.95fr_0.95fr] gap-2">
                    <div>
                      <label
                        htmlFor={dimInputId}
                        className="mb-1 flex items-center gap-1 text-[11.5px] font-semibold text-[#3C332B]"
                      >
                        <Ruler className="h-3 w-3 text-[#7D6E5D] shrink-0" />
                        <span className="truncate">L&apos;3bar</span>
                      </label>
                      <input
                        id={dimInputId}
                        type="text"
                        inputMode="text"
                        value={row.dimensions}
                        onChange={(e) =>
                          handleUpdateItem(idx, { dimensions: e.target.value })
                        }
                        placeholder="29/22"
                        aria-label={`Dimensions L'3bar ligne ${idx + 1}`}
                        className="w-full rounded-lg border border-[#E6DDD0] bg-white px-2.5 py-2 text-xs font-medium text-[#231E19] tabular-nums placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={qtyInputId}
                        className="mb-1 block text-[11.5px] font-semibold text-[#3C332B] truncate"
                      >
                        # Qté (pcs)
                      </label>
                      <input
                        id={qtyInputId}
                        type="number"
                        min={1}
                        step={1}
                        value={row.quantity}
                        onChange={(e) =>
                          handleUpdateItem(idx, { quantity: e.target.value })
                        }
                        aria-label={`Quantité (pièces) ligne ${idx + 1}`}
                        className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-medium text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none ${
                          rowError?.quantity ? 'border-[#C94435]' : 'border-[#E6DDD0]'
                        }`}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={priceInputId}
                        className="mb-1 flex items-center gap-1 text-[11.5px] font-semibold text-[#3C332B]"
                      >
                        <Tag className="h-3 w-3 text-[#7D6E5D] shrink-0" />
                        <span className="truncate">{t('orderForm.unitPrice')}</span>
                      </label>
                      <input
                        id={priceInputId}
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.unitPrice}
                        onChange={(e) =>
                          handleUpdateItem(idx, {
                            unitPrice: e.target.value,
                            priceTouched: true,
                          })
                        }
                        aria-label={`Prix unitaire (DH) ligne ${idx + 1}`}
                        className={`w-full rounded-lg border bg-white px-2.5 py-2 text-xs font-medium text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none ${
                          rowError?.unitPrice ? 'border-[#C94435]' : 'border-[#E6DDD0]'
                        }`}
                      />
                    </div>
                  </div>

                  {(rowError?.quantity || rowError?.unitPrice) && (
                    <p className="text-[11px] font-medium text-[#C94435]">
                      {rowError.quantity ?? rowError.unitPrice}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {items.length > 1 && (
            <p className="text-[11.5px] font-medium text-[#6E6256] tabular-nums">
              {items.length} formats · {totalQuantity} pièces au total
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="order-status"
              className="mb-1.5 block text-[13px] font-semibold text-[#3C332B]"
            >
              {t('orderForm.status')}
            </label>
            <select
              id="order-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as OrderStatus)}
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2 text-sm text-[#231E19] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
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
              htmlFor="order-notes"
              className="mb-1.5 block text-[13px] font-semibold text-[#3C332B]"
            >
              Note (optionnel)
            </label>
            <input
              id="order-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Impression, couleur..."
              className="w-full rounded-xl border border-[#E6DDD0] bg-[#FAF8F5] px-3 py-2 text-sm text-[#231E19] placeholder:text-[#A3988C] focus:border-[#A57A3B] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Résumé financier */}
        <div className="rounded-xl border border-[#EDE1CE] bg-[#FAF4EA] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex items-center gap-2">
              <span className="font-medium text-[#4A3F35]">{t('orderForm.totalAmount')}</span>
              <button
                type="button"
                onClick={toggleManualTotal}
                className="inline-flex items-center gap-1 rounded-md border border-[#DCCBB2] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#8A6229] transition-colors hover:bg-[#F3E9D8]"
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
              <div className="flex items-center gap-1.5">
                <input
                  id="order-manual-total"
                  aria-label="Total ajusté manuellement (DH)"
                  type="number"
                  min={0}
                  step="0.01"
                  value={manualTotalInput}
                  onChange={(e) => setManualTotalInput(e.target.value)}
                  className="w-24 rounded-lg border border-[#A57A3B] bg-white px-2 py-1 text-right text-sm font-bold text-[#231E19] tabular-nums focus:outline-none"
                />
                <span className="text-xs font-bold text-[#5C4E41]">DH</span>
              </div>
            ) : (
              <span dir="ltr" className="tabular-nums text-[15px] font-bold text-[#231E19]">
                {formatCurrencyDH(effectiveTotal)}
              </span>
            )}
          </div>
          {errors.total && (
            <p className="text-xs font-medium text-[#C94435]">{errors.total}</p>
          )}

          <div className="flex items-center justify-between gap-2 text-sm">
            <label
              htmlFor="order-advance"
              className="font-medium text-[#4A3F35]"
            >
              {t('orderForm.paidAmount')}
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="order-advance"
                type="number"
                min={0}
                step="0.01"
                value={advancePaid}
                onChange={(e) => {
                  setAdvancePaid(e.target.value);
                  if (errors.advancePaid) {
                    setErrors((prev) => ({ ...prev, advancePaid: undefined }));
                  }
                }}
                className={`w-24 rounded-lg border bg-white px-2.5 py-1 text-right text-sm font-semibold text-[#231E19] tabular-nums focus:border-[#A57A3B] focus:outline-none ${
                  errors.advancePaid ? 'border-[#C94435]' : 'border-[#E0D2BE]'
                }`}
              />
              <span className="text-xs font-semibold text-[#5C4E41]">DH</span>
            </div>
          </div>
          {errors.advancePaid && (
            <p className="text-xs font-medium text-[#C94435]">
              {errors.advancePaid}
            </p>
          )}

          <div className="border-t border-[#E6D8C3] pt-2.5 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#3C332B]">
              <Wallet className="h-4 w-4 text-[#9E7234]" />
              <span>{t('orderForm.remainingAmount')}</span>
            </span>
            <span dir="ltr" className="tabular-nums text-[20px] font-bold text-[#9E7234]">
              {formatCurrencyDH(remainingPayment)}
            </span>
          </div>
        </div>

        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-[#E8B4AE] bg-[#FDF2F0] px-3.5 py-2.5 text-xs font-medium text-[#A93529]"
          >
            {submitError}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-xl border border-[#BFE0CA] bg-[#EEF7F1] px-3.5 py-2.5 text-xs font-medium text-[#226B3F]"
          >
            {successMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#A57A3B] px-4 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#8E672F] disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
        >
          <Check className="h-4 w-4 stroke-[2.5]" />
          <span>
            {isSubmitting ? t('common.loading') : t('orderForm.submitCreate')}
          </span>
        </button>
      </form>
    </section>
  );
}
