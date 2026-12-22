import { useBranchSettings } from "@/hooks/useBranchSettings";
import { boundedLines, acceptsCalciExpression, orderIdSearchText } from '@/utils/boundedLineParse';
import { useNearExpiryItems } from '@/hooks/useNearExpiryItems';
import { buildItemTrie } from '@/utils/searchTrie';
import { useMostSoldItems } from '@/hooks/useMostSoldItems';
import { expiryLabel } from '@/utils/expiryPricing';
import { getStoredFooterMessage, getStoredBillFont, getStoredBillFontScale } from '@/utils/billFontUtils';
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import { ShoppingCart, Plus, Minus, Search, Grid, List, X, Trash2, Edit2, Check, Package, ChevronRight, Scale, UtensilsCrossed, Maximize2, Minimize2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { CompletePaymentDialog } from '@/components/CompletePaymentDialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Bell, Clipboard, Calculator, AlertCircle, Delete, Printer, Keyboard, PauseCircle } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { PrinterErrorDialog } from '@/components/PrinterErrorDialog';
import { PrinterStatusPanel } from '@/components/PrinterStatusPanel';
import { TableSelector } from '@/components/TableSelector';
import { getCachedImageUrl, cacheImageUrl, getCDNUrl, handleImageError } from '@/utils/imageUtils';
import { getInstantBillNumber, initBillCounter, syncBillCounter } from '@/utils/billNumberGenerator';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRealTimeUpdates } from '@/hooks/useRealTimeUpdates';
import { printReceipt, PrintData } from '@/utils/bluetoothPrinter';
import { printKOTs, KOTPrintStationResult, groupItemsByStation, buildKOTBytes, type KOTItem } from '@/utils/kotGenerator';
import { kitchenPrinter } from '@/utils/kitchenPrinter';
import { routeKitchenTickets } from '@/utils/kitchenPrinterConfig';
import { checkOfflineLicenseStatus } from '@/utils/offlineLicenseManager';
import { printBrowserReceipt } from '@/utils/browserPrinter';
import { toast as sonnerToast } from 'sonner';
import { format } from 'date-fns';
import { useBarcodeScanner } from '@/hooks/useBarcodeScanner';
import { getShortUnit, formatQuantityWithUnit, formatStoredQuantity, isWeightOrVolumeUnit, parseQuickChipQuantity, calculateSmartQtyCount, convertToInventoryUnit } from '@/utils/timeUtils';
import { useBranchScopedQuery } from '@/hooks/useBranchScopedQuery';
import { AllBranchesReadOnlyBanner } from '@/components/AllBranchesReadOnlyBanner';
import { useBranch } from '@/contexts/BranchContext';
import { cn } from '@/lib/utils';
import { ZReportDialog } from '@/components/ZReportDialog';
import { SafeDropDialog } from '@/components/SafeDropDialog';
import VoiceBillingButton, { VoiceIntent } from '@/components/VoiceBillingButton';
import { getStationMap } from '@/utils/stationPrinters';
import { getKOTStatusBadgeInfo } from '@/utils/seatUtils';
import { CustomItemDialog } from '@/components/CustomItemDialog';
import { useWeighingScale } from '@/hooks/useWeighingScale';
import { reportAntiTheft, openCashDrawerNoSale, diffRemovedItems } from '@/utils/antiTheft';
import { VoidBillDialog } from '@/components/VoidBillDialog';
import { invalidateRelatedData } from '@/utils/cacheUtils';
import { QuickCounterPad } from '@/components/QuickCounterPad';
import { useFillToBottom } from '@/hooks/useFillToBottom';
import { syncAllMissingCalciQuickKeys } from '@/utils/calciQuickKeyUtils';
import { ParkedCartsSheet } from '@/components/ParkedCartsSheet';
import { addParked, removeParked, loadParked, saveParked, MAX_PARKED, type ParkedCart } from '@/utils/parkedCarts';
import { canUsePortions, changePortion, getPortionSize, portionFactor, portionLineTotal, portionQuantity, portionUnitPrice, type PortionSize } from '@/utils/portionSize';
import { buildCounterKitchenOrder } from '@/utils/counterKitchenOrder';
import { seatCheckoutUrl } from '@/utils/seatCheckout';
import { BillingMobileMenuSheet } from '@/components/BillingMobileMenuSheet';
import { LoyaltyBadge } from '@/components/LoyaltyBadge';
import { AddExpenseDialog } from '@/components/AddExpenseDialog';
import { OvernightShiftWarningDialog } from '@/components/OvernightShiftWarningDialog';
import { exportDailyAccountantReport, type AccountantBill } from '@/utils/exportUtils';
import { getActiveHappyHourRule, getEffectiveItemPrice, type HappyHourRule } from '@/utils/happyHourUtils';
import { PrinterHealthBanner } from '@/components/PrinterHealthBanner';
import { getPolePairingToken, getPoleDisplayUrl } from '@/utils/polePairing';
import { FileDown, Sparkles, Tv2 } from 'lucide-react';

// BroadcastChannel for instant cross-tab sync
const billsChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('bills-updates') : null;
interface Item {
  id: string;
  name: string;
  price: number;
  image_url?: string;
  video_url?: string;
  media_type?: 'image' | 'gif' | 'video';
  is_active: boolean;
  category?: string;
  unit?: string;
  base_value?: number;
  quantity_step?: number;
  quick_chips?: string[];
  stock_quantity?: number;
  minimum_stock_alert?: number;
  unlimited_stock?: boolean;
  price_zomato?: number;
  price_swiggy?: number;
  tax_rate_id?: string | null;
  is_tax_inclusive?: boolean;
  hsn_code?: string | null;
}

// Helper to check if item has low stock
const isLowStock = (item: Item): boolean => {
  if (item.stock_quantity === null || item.stock_quantity === undefined) return false;
  if (item.minimum_stock_alert === null || item.minimum_stock_alert === undefined) return false;
  return item.stock_quantity <= item.minimum_stock_alert;
};

// Removed inline getSimplifiedUnit - now using getShortUnit from timeUtils
interface CartItem extends Item {
  quantity: number;
  store_price?: number;
  item_name_override?: string;
  portion_size?: PortionSize;
  portion_original_name?: string;
}
interface PaymentType {
  id: string;
  payment_type: string;
  is_disabled: boolean;
  is_default: boolean;
}
interface ItemCategory {
  id: string;
  name: string;
  is_deleted: boolean;
  print_station?: string | null;
}

const CategoryScrollBar = React.memo(({ categories, selectedCategory, onSelectCategory, categoryOrder, items }: {
  categories: ItemCategory[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  categoryOrder: string[];
  items: Item[];
}) => {
  // Sort categories based on saved order
  const sortedCategories = useMemo(() => [...categories].sort((a, b) => {
    const indexA = categoryOrder.indexOf(a.name);
    const indexB = categoryOrder.indexOf(b.name);
    if (indexA === -1 && indexB === -1) return a.name.localeCompare(b.name);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  }), [categories, categoryOrder]);

  // Calculate item counts per category in a single O(N) pass
  const { categoryCounts, totalActiveItems } = useMemo(() => {
    const counts: Record<string, number> = {};
    let total = 0;
    items.forEach(item => {
      if (item.is_active) {
        total++;
        if (item.category) counts[item.category] = (counts[item.category] || 0) + 1;
      }
    });
    return { categoryCounts: counts, totalActiveItems: total };
  }, [items]);

  const getCategoryCount = (categoryName: string) => categoryCounts[categoryName] || 0;

  const { t } = useTranslation();
  return (
    <div className="mb-3 w-full overflow-hidden">
      <div className="flex gap-2 pb-2 overflow-x-auto scrollbar-hide" style={{ maxWidth: '100%' }}>
        <button
          type="button"
          onClick={() => onSelectCategory('all')}
          className={`whitespace-nowrap flex-shrink-0 transition-colors ${selectedCategory === 'all'
            ? 'bg-primary text-primary-foreground rounded-full px-4 py-1.5 font-semibold text-sm shadow-sm'
            : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-card dark:text-gray-300 dark:hover:bg-[#262B31] rounded-full px-4 py-1.5 text-sm'
            }`}
        >
          {t('common.all')} ({totalActiveItems})
        </button>
        {sortedCategories.map((category) => (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelectCategory(category.name)}
            className={`whitespace-nowrap flex-shrink-0 transition-colors ${selectedCategory === category.name
              ? 'bg-primary text-primary-foreground rounded-full px-4 py-1.5 font-semibold text-sm shadow-sm'
              : 'bg-gray-100 text-gray-600 hover:bg-gray-200 dark:bg-card dark:text-gray-300 dark:hover:bg-[#262B31] rounded-full px-4 py-1.5 text-sm'
              }`}
          >
            {category.name} ({getCategoryCount(category.name)})
          </button>
        ))}
      </div>
    </div>
  );
});
interface Bill {
  id: string;
  bill_no: string;
  total_amount: number;
  discount: number;
  payment_mode: string;
  date: string;
  created_at: string;
}
interface BillItem {
  id: string;
  item_id: string;
  quantity: number;
  price: number;
  total: number;
  items: {
    id: string;
    name: string;
    price: number;
    image_url?: string;
    is_active: boolean;
  };
}
type PaymentMode = "cash" | "upi" | "card" | "other";

const getChannelPrice = (item: any, channel: 'store' | 'zomato' | 'swiggy') => {
  if (channel === 'zomato') return item.price_zomato !== null && item.price_zomato !== undefined && item.price_zomato !== '' ? Number(item.price_zomato) : item.store_price !== undefined ? item.store_price : item.price;
  if (channel === 'swiggy') return item.price_swiggy !== null && item.price_swiggy !== undefined && item.price_swiggy !== '' ? Number(item.price_swiggy) : item.store_price !== undefined ? item.store_price : item.price;
  return item.store_price !== undefined ? item.store_price : item.price;
};

interface BillingGridItemCardProps {
  item: Item;
  cartQuantity: number;
  orderChannel: 'store' | 'zomato' | 'swiggy';
  onAddToCart: (item: Item) => void;
  onAddToCartWithChip: (item: Item, chip: string) => void;
  onAddToCartWithAmount: (item: Item, amount: number) => void;
  onUpdateQuantity: (id: string, change: number) => void;
  expiryDays?: number | null;
  isFastMover?: boolean;
  /** Quick-key code assigned to this item (e.g. '1', '42') */
  quickCode?: string;
}

const BillingGridItemCard = React.memo(({
  item,
  cartQuantity,
  orderChannel,
  onAddToCart,
  onAddToCartWithChip,
  onAddToCartWithAmount,
  onUpdateQuantity,
  expiryDays,
  isFastMover,
  quickCode,
}: BillingGridItemCardProps) => {
  const cachedImageUrl = getCachedImageUrl(item.id);
  const imageUrl = item.image_url || cachedImageUrl;

  // Cache the image URL if it exists
  if (item.image_url && !cachedImageUrl) {
    cacheImageUrl(item.id, item.image_url);
  }
  const isInCart = cartQuantity > 0;
  const unitLabel = getShortUnit(item.unit);
  const lowStock = isLowStock(item);

  return (
    <div className={`relative bg-white dark:bg-card rounded-2xl border p-4 flex flex-col shadow-sm hover:shadow-lg hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 ${isInCart ? 'border-[hsl(var(--primary))] ring-1 ring-[hsl(var(--primary))]/50 shadow-md' : lowStock ? 'border-orange-500 dark:border-orange-400' : 'border-border dark:border-border hover:border-[hsl(var(--primary))]/50'}`}>
      {/* Image container with quantity badge */}
      <div className="relative aspect-[4/3] mb-1 bg-muted/50 dark:bg-[#22262B] rounded-lg overflow-hidden flex-shrink-0">
        {/* Quick-key badge */}
        {quickCode && (
          <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-md bg-zinc-900/80 text-amber-300 font-mono text-[10px] font-bold shadow-sm backdrop-blur-sm border border-amber-400/30">
            #{quickCode}
          </span>
        )}

        {/* Media rendering - supports images, GIFs, and videos */}
        {item.media_type === 'video' ? (
          <video
            src={item.video_url || item.image_url}
            className="w-full h-full object-cover"
            muted
            loop
            autoPlay
            playsInline
          />
        ) : (item.image_url || item.video_url) ? (
          <img
            src={item.media_type === 'gif' ? (item.video_url || item.image_url) : (getCachedImageUrl(item.id) || item.image_url)}
            alt={item.name}
            className="w-full h-full object-cover"
            onError={e => handleImageError(e, item.image_url)}
          />
        ) : null}
        <div className={`${(item.image_url || item.video_url) ? 'hidden' : ''} w-full h-full flex items-center justify-center text-amber-600/70 dark:text-amber-400/70`}>
          <Package className="w-8 h-8" />
        </div>

        {/* Low stock badge - shown at top left */}
        {lowStock && (
          <div className="absolute top-1 left-1 bg-orange-500 text-white text-[11px] font-bold px-1.5 py-0.5 rounded shadow-sm">
            Low: {formatStoredQuantity(item.stock_quantity!, (item as any).inventory_unit || item.unit)}
          </div>
        )}

        {/* Sell-first / fast-mover chips (advisory only) */}
        {(expiryDays != null || isFastMover) && (
          <div className="absolute top-1 right-1 flex flex-col items-end gap-0.5">
            {expiryDays != null && (
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm ${expiryDays <= 1 ? 'bg-destructive text-destructive-foreground' : 'bg-warning text-warning-foreground'}`}>
                ⚡ {expiryLabel(expiryDays)}
              </span>
            )}
            {isFastMover && (
              <span  className="text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm text-white">🔥 Fast</span>
            )}
          </div>
        )}

        {/* Small rectangle quantity badge - shown when item is in cart */}
        {isInCart && (
          <div className="absolute bottom-1 right-1 bg-[hsl(var(--qty-badge))] text-white text-[13px] font-bold px-2 py-0.5 rounded shadow-md flex items-center gap-0.5">
            <span>{formatQuantityWithUnit(cartQuantity, item.unit)}</span>
          </div>
        )}
      </div>

      <div className="flex-1 flex flex-col min-h-0 px-0.5">
        <h3 className="font-semibold text-sm mb-0.5 line-clamp-1 flex-shrink-0 text-gray-900 dark:text-white">{item.name}</h3>
        <p className="mb-1 flex-shrink-0 font-bold text-sm num-tabular text-foreground">
          ₹{getChannelPrice(item, orderChannel).toFixed(2)} / {item.base_value && item.base_value > 1 ? `${item.base_value}${unitLabel}` : unitLabel}
        </p>

        {isInCart ? (
          <div className="flex items-center justify-center gap-1.5 mt-auto">
            <Button size="sm" variant="outline" onClick={() => onUpdateQuantity(item.id, -1)} className="h-7 w-7 p-0 rounded-full bg-gray-200 dark:bg-[#262B31] text-gray-900 dark:text-white border-0 hover:opacity-80">
              <Minus className="h-3 w-3" />
            </Button>
            <span className="font-bold min-w-[1.5rem] text-center text-base dark:text-white">{cartQuantity}</span>
            <Button size="sm" variant="default" onClick={() => onUpdateQuantity(item.id, 1)} className="h-7 w-7 p-0 rounded-full border-0 hover:scale-105 transition-transform font-bold">
              <Plus className="h-3 w-3" />
            </Button>
          </div>
        ) : (
          <div className="mt-auto space-y-1.5 flex flex-col justify-end">
            {item.quick_chips && item.quick_chips.length > 0 && (
              <div className="flex flex-wrap gap-1 justify-center mb-1">
                {item.quick_chips.map((chip, idx) => {
                  const isAmt = chip.startsWith('₹');
                  return (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isAmt) {
                          onAddToCartWithAmount(item, parseFloat(chip.replace(/[^0-9.]/g, '')));
                        } else {
                          onAddToCartWithChip(item, chip);
                        }
                      }}
                      className="px-2 py-0.5 text-[10px] font-semibold rounded-lg border border-amber-500/30 bg-muted/500/10 text-amber-700 dark:text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))] hover:text-black shadow-sm transition-all duration-200 hover:scale-105 active:scale-95"
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            )}
            <Button variant="default" onClick={() => onAddToCart(item)} className="w-full h-9 rounded-full font-bold hover:scale-105 transition-transform shadow-sm text-xs">
              + Add
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  return prevProps.cartQuantity === nextProps.cartQuantity &&
         prevProps.orderChannel === nextProps.orderChannel &&
         prevProps.item.price === nextProps.item.price &&
         prevProps.item.name === nextProps.item.name &&
         prevProps.item.image_url === nextProps.item.image_url &&
         prevProps.item.video_url === nextProps.item.video_url &&
         prevProps.item.stock_quantity === nextProps.item.stock_quantity &&
         prevProps.quickCode === nextProps.quickCode;
});

interface BillingListItemCardProps {
  item: Item;
  cartQuantity: number;
  orderChannel: 'store' | 'zomato' | 'swiggy';
  onAddToCart: (item: Item) => void;
  onAddToCartWithChip: (item: Item, chip: string) => void;
  onAddToCartWithAmount: (item: Item, amount: number) => void;
  onUpdateQuantity: (id: string, change: number) => void;
  expiryDays?: number | null;
  isFastMover?: boolean;
  quickCode?: string;
}

const BillingListItemCard = React.memo(({
  item,
  cartQuantity,
  orderChannel,
  onAddToCart,
  onAddToCartWithChip,
  onAddToCartWithAmount,
  onUpdateQuantity,
  expiryDays,
  isFastMover,
  quickCode,
}: BillingListItemCardProps) => {
  const cachedImageUrl = getCachedImageUrl(item.id);
  const imageUrl = item.image_url || cachedImageUrl;
  if (item.image_url && !cachedImageUrl) {
    cacheImageUrl(item.id, item.image_url);
  }
  const isInCart = cartQuantity > 0;
  return (
    <Card className="hover:shadow-md hover:scale-[1.01] transition-all duration-200 border border-border dark:border-border bg-white dark:bg-card rounded-2xl shadow-sm">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-2 flex-1 min-w-0">
            {/* Top row: Image + Name/Price */}
            <div className="flex items-center space-x-3 min-w-0">
              {/* Image */}
              <div className="w-12 h-12 bg-muted/50 dark:bg-[#22262B] rounded-lg overflow-hidden flex-shrink-0">
                {item.media_type === 'video' ? (
                  <video
                    src={item.video_url || item.image_url}
                    className="w-full h-full object-cover"
                    muted
                    loop
                    autoPlay
                    playsInline
                  />
                ) : (item.image_url || item.video_url) ? (
                  <img
                    src={item.media_type === 'gif' ? (item.video_url || item.image_url) : (imageUrl || item.image_url)}
                    alt={item.name}
                    className="w-full h-full object-cover"
                    onError={e => handleImageError(e, item.image_url)}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-amber-600/70 dark:text-amber-400/70">
                    <Package className="w-6 h-6" />
                  </div>
                )}
              </div>

              {/* Name and Price */}
              <div className="min-w-0">
                <h3 className="font-semibold text-sm truncate flex items-center gap-1.5 text-gray-900 dark:text-white">
                  {item.name}
                  {quickCode && (
                    <span className="px-1.5 py-0.5 rounded-md bg-zinc-900/80 text-amber-300 font-mono text-[10px] font-bold border border-amber-400/30 flex-shrink-0">#{quickCode}</span>
                  )}
                </h3>
                {(expiryDays != null || isFastMover || isLowStock(item)) && (
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {expiryDays != null && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${expiryDays <= 1 ? 'bg-destructive text-destructive-foreground' : 'bg-warning text-warning-foreground'}`}>⚡ {expiryLabel(expiryDays)}</span>
                    )}
                    {isFastMover && <span  className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white">🔥 Fast</span>}
                    {isLowStock(item) && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-warning text-warning-foreground">Low stock</span>}
                  </div>
                )}
                <p className="text-lg font-bold text-foreground">₹{getChannelPrice(item, orderChannel)}/{item.base_value && item.base_value > 1 ? `${item.base_value}${getShortUnit(item.unit)}` : getShortUnit(item.unit)}</p>
              </div>
            </div>

            {/* Quick chips row - shown below the item when not in cart */}
            {!isInCart && item.quick_chips && item.quick_chips.length > 0 && (
              <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto pb-1 w-full [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {item.quick_chips.map((chip, idx) => {
                  const isAmt = chip.startsWith('₹');
                  return (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isAmt) {
                          onAddToCartWithAmount(item, parseFloat(chip.replace(/[^0-9.]/g, '')));
                        } else {
                          onAddToCartWithChip(item, chip);
                        }
                      }}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-amber-500/30 bg-muted/500/10 text-amber-700 dark:text-[hsl(var(--primary))] hover:bg-[hsl(var(--primary))] hover:text-black shadow-sm transition-all duration-200 hover:scale-105 active:scale-95 whitespace-nowrap"
                    >
                      {chip}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add / Quantity control - vertically centered right */}
          <div className="shrink-0 pl-1">
            {isInCart ? (
              <div className="flex items-center space-x-2 bg-muted/500/15 dark:bg-[#22262B] rounded-full py-1 px-3">
                <Button variant="ghost" size="sm" onClick={() => onUpdateQuantity(item.id, -1)} className="h-6 w-6 p-0 rounded-full dark:text-white">
                  <Minus className="w-3 h-3" />
                </Button>
                <span className="font-semibold min-w-[20px] text-center dark:text-white">
                  {cartQuantity}
                </span>
                <Button variant="ghost" size="sm" onClick={() => onUpdateQuantity(item.id, 1)} className="h-6 w-6 p-0 rounded-full dark:text-white">
                  <Plus className="w-3 h-3" />
                </Button>
              </div>
            ) : (
              <Button variant="default" onClick={() => onAddToCart(item)} className="rounded-full font-bold hover:scale-105 transition-transform shadow-sm h-9 px-4 text-xs">
                + Add
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}, (prevProps, nextProps) => {
  return prevProps.cartQuantity === nextProps.cartQuantity &&
         prevProps.orderChannel === nextProps.orderChannel &&
         prevProps.item.price === nextProps.item.price &&
         prevProps.item.name === nextProps.item.name &&
         prevProps.item.image_url === nextProps.item.image_url &&
         prevProps.item.video_url === nextProps.item.video_url &&
         prevProps.item.stock_quantity === nextProps.item.stock_quantity;
});

const Billing = () => {
  const { profile, adminProfileId } = useAuth();
  const { t } = useTranslation();
  const adminId = adminProfileId;
  const nearExpiryMap = useNearExpiryItems(adminProfileId);
  const { mostSoldItems: fastMoverList } = useMostSoldItems(8);
  const fastMoverIds = useMemo(() => new Set(fastMoverList.map(m => m.id)), [fastMoverList]);
  const { branchFilterId, isAllBranchesView, operatingBranchId, activeBranch } = useBranchScopedQuery(() => {
    fetchItems();
  });
  const location = useLocation();
  const navigate = useNavigate();
  const [items, setItems] = useState<Item[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  type SavedCart = { id: number; label: string; items: CartItem[]; customerName: string; customerPhone: string; };
  const [savedCarts, setSavedCarts] = useState<SavedCart[]>([]);
  const [activeCartId, setActiveCartId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>(() => {
    return localStorage.getItem('billing-view-mode') as 'grid' | 'list' || 'grid';
  });
  const [billingMode, setBillingMode] = useState<'qty' | 'amount'>('qty');
  const [paymentTypes, setPaymentTypes] = useState<PaymentType[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<string>('');
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [openingCash, setOpeningCash] = useState<string>('');
  const [openingShiftLoading, setOpeningShiftLoading] = useState(false);
  const [shiftName, setShiftName] = useState('');
  const [activeShift, setActiveShift] = useState<any>(null);
  const [zReportOpen, setZReportOpen] = useState(false);
  const [safeDropOpen, setSafeDropOpen] = useState(false);
  const [lastShiftHandover, setLastShiftHandover] = useState<{ amount: number } | null>(null);

  // Happy Hour state
  const [happyHourRules, setHappyHourRules] = useState<HappyHourRule[]>([]);
  const [activeHappyHourRule, setActiveHappyHourRule] = useState<HappyHourRule | null>(null);
  const happyHourRulesRef = useRef<HappyHourRule[]>([]);
  const [discount, setDiscount] = useState(0);
  const { data: shopSettings } = useBranchSettings<any>('shop_settings');

  // Customer Pole Display broadcast channel (same-device secondary window)
  const poleChannelRef = useRef<BroadcastChannel | null>(null);
  const supabasePoleChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const [poleDialogOpen, setPoleDialogOpen] = useState(false);
  const [poleQrDataUrl, setPoleQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      poleChannelRef.current = new BroadcastChannel('zenpos-customer-pole');
    }
    // Supabase realtime pole channel (cross-device)
    // Private, unguessable pairing code per till (not the branch id) so nobody can watch another shop's cart
    const poleToken = getPolePairingToken();
    supabasePoleChannelRef.current = supabase.channel(`pole:${poleToken}`);
    supabasePoleChannelRef.current.subscribe();
    return () => {
      poleChannelRef.current?.close();
      if (supabasePoleChannelRef.current) supabase.removeChannel(supabasePoleChannelRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operatingBranchId, profile?.id]);

  // Generate QR for Pole Display pairing dialog
  useEffect(() => {
    if (!poleDialogOpen) return;
    const poleUrl = getPoleDisplayUrl();
    import('qrcode').then(QRCode => {
      QRCode.default.toDataURL(poleUrl, { width: 200, margin: 2 })
        .then(url => setPoleQrDataUrl(url))
        .catch(() => setPoleQrDataUrl(''));
    }).catch(() => {});
  }, [poleDialogOpen, operatingBranchId, profile?.id]);
  const [overnightShift, setOvernightShift] = useState<{ id: string; opened_at: string; opening_cash: number; shift_name?: string } | null>(null);
  const [showOvernightWarning, setShowOvernightWarning] = useState(false);

  // Check for open shift
  useEffect(() => {
    
    const checkShift = async () => {
      if (!adminId) return;
      const branchId = operatingBranchId || profile?.id;
      
      // 1. Check if shift management is enabled for this branch
      const { data: settingsData } = await supabase
        .from('shop_settings')
        .select('shift_management_enabled')
        .eq('user_id', adminId)
        .eq('branch_id', branchId)
        .maybeSingle();
        
      const isShiftEnabled = settingsData?.shift_management_enabled === true;
      
      if (!isShiftEnabled) {
        setShowShiftModal(false);
        return;
      }
      
      const { data, error } = await supabase
        .from('shifts')

        .select('id, status, opened_at, opening_cash, shift_name')
        .eq('admin_id', adminId)
        .eq('branch_id', branchId)
        .eq('status', 'open')
        .maybeSingle();

      if (!data) {
        setShowShiftModal(true);
        setActiveShift(null);
        // Load last shift handover float for banner
        try {
          const { data: lastReconRaw } = await (supabase as any)
            .from('shift_reconciliations')
            .select('actual_cash, handover_float, closed_at')
            .eq('admin_id', adminId)
            .eq('branch_id', branchId)
            .order('closed_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          const lastRecon = lastReconRaw as { actual_cash: number; handover_float: number | null; closed_at: string } | null;
          if (lastRecon && lastRecon.closed_at) {
            const closedAt = new Date(lastRecon.closed_at);
            const diffH = (Date.now() - closedAt.getTime()) / 3600000;
            if (diffH < 24) {
              const amt = Number((lastRecon as any).handover_float ?? lastRecon.actual_cash ?? 0);
              if (amt > 0) setLastShiftHandover({ amount: amt });
            }
          }
        } catch { /* ignore */ }
      } else {
        // Check if shift is from a previous day (overnight unclosed shift)
        const shiftOpenedDate = new Date(data.opened_at);
        const now = new Date();
        const isDifferentDay = shiftOpenedDate.toDateString() !== now.toDateString();
        const ageHours = (now.getTime() - shiftOpenedDate.getTime()) / (1000 * 60 * 60);
        const isOvernightUnclosed = isDifferentDay || ageHours >= 14;

        if (isOvernightUnclosed) {
          setOvernightShift(data);
          setShowOvernightWarning(true);
          setShowShiftModal(false);
          setActiveShift(null);
        } else {
          setShowShiftModal(false);
          setActiveShift(data);
        }
      }
    };
    if (adminId && !isAllBranchesView) {
       checkShift();
    } else {
       setShowShiftModal(false);
    }
  }, [adminId, operatingBranchId, profile, isAllBranchesView]);

  // Fetch happy hour rules and check active rule every minute
  useEffect(() => {
    if (!adminId) return;
    const loadRules = async () => {
      const { data } = await (supabase as any)
        .from('happy_hours')
        .select('*')
        .eq('admin_id', adminId);
      const branchForRules = operatingBranchId || null;
      const rules: HappyHourRule[] = ((data || []) as any[]).filter(r =>
        r.is_active !== false &&
        (r.applies_to ?? 'all') === 'all' &&
        (!r.branch_id || !branchForRules || r.branch_id === branchForRules)
      );
      happyHourRulesRef.current = rules;
      setHappyHourRules(rules);
      setActiveHappyHourRule(getActiveHappyHourRule(rules));
    };
    loadRules();
    const id = setInterval(() => {
      setActiveHappyHourRule(getActiveHappyHourRule(happyHourRulesRef.current));
    }, 30_000);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminId, operatingBranchId]);

  const handleOpenShift = async () => {
    if (!openingCash || isNaN(Number(openingCash))) {
      toast({ title: 'Invalid Amount', description: 'Please enter a valid opening cash amount.', variant: 'destructive' });
      return;
    }
    setOpeningShiftLoading(true);
    try {
      const branchId = operatingBranchId || profile?.id;
      const { data: opened, error } = await supabase.from('shifts').insert({
        admin_id: adminId,
        branch_id: branchId,
        user_id: profile?.id,
        opening_cash: Number(openingCash),
        status: 'open',
        shift_name: shiftName || 'General Shift',
      } as any).select('id, status, opened_at, opening_cash, shift_name').maybeSingle();
      if (error) throw error;
      let floatConfirmed = false;
      if (opened?.id) {
        setActiveShift(opened);
        // The signed-in cashier accepts the previous cashier's float under their own login.
        try {
          const { data: accepted } = await (supabase.rpc as any)('confirm_shift_float', { p_shift_id: opened.id });
          floatConfirmed = (accepted as any)?.accepted === true;
        } catch (confirmErr) {
          console.warn('Float confirmation failed:', confirmErr);
        }
      }
      toast({
        title: 'Shift Started',
        description: floatConfirmed
          ? `Opening cash ₹${Number(openingCash).toLocaleString('en-IN')} confirmed under your login.`
          : 'Your shift has been opened successfully.',
      });
      setShowShiftModal(false);
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setOpeningShiftLoading(false);
    }
  };


  // ── 1-tap Accountant Daily Export ─────────────────────────────────────────
  const handleAccountantExport = useCallback(async () => {
    if (!adminId) return;
    const branchId = operatingBranchId || profile?.id;
    const todayStr = new Date().toISOString().split('T')[0];
    try {
      const { data: allowed, error: permissionError } = await supabase.rpc('can_read_report_bills', { p_admin_id: adminId, p_branch_id: branchId || null });
      if (permissionError || !allowed) throw new Error('Reports access and an unlocked report PIN are required');
      let q = (supabase as any)
        .from('bills')
        .select('bill_no, created_at, payment_mode, total_amount, total_tax, discount, round_off, is_deleted')
        .eq('admin_id', adminId)
        .gte('created_at', `${todayStr}T00:00:00`)
        .order('created_at', { ascending: true });
      if (branchId) q = q.eq('branch_id', branchId);
      const { data, error } = await q;
      if (error) throw error;
      exportDailyAccountantReport({
        bills: ((data || []) as any[]).map((b): AccountantBill => {
          const tax = Number(b.total_tax ?? 0);
          return {
            ...b,
            taxable_amount: Number(b.total_amount ?? 0) - tax,
            cgst: tax / 2,
            sgst: tax / 2,
            igst: 0,
          };
        }),
        date: todayStr,
        shopName: (shopSettings as any)?.shop_name,
        gstin: (shopSettings as any)?.gstin,
        branchName: (activeBranch as any)?.name,
      });
      toast({ title: 'Export Ready', description: `zenpos-accountant-daily-${todayStr}.csv downloaded.` });
    } catch (err: any) {
      toast({ title: 'Export Failed', description: err.message, variant: 'destructive' });
    }
  }, [adminId, operatingBranchId, profile, shopSettings, activeBranch]);

  const [editingQuantity, setEditingQuantity] = useState<string | null>(null);
  const [tempQuantity, setTempQuantity] = useState<string>('');
  const [editingBill, setEditingBill] = useState<Bill | null>(null);
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [additionalCharges, setAdditionalCharges] = useState<any[]>([]);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isCustomItemOpen, setIsCustomItemOpen] = useState(false);
  
  // Weighing Scale Integration
  const { weight: scaleWeight, isConnected: isScaleConnected, isSupported: isScaleSupported, isBluetoothSupported, isUsbSupported, connectUSB, connectBluetooth, disconnect: disconnectScale, nativeDevices: scaleNativeDevices, showNativePicker: showScaleNativePicker, setShowNativePicker: setShowScaleNativePicker, connectNativeBluetooth } = useWeighingScale();

  const [displaySettings, setDisplaySettings] = useState({
    items_per_row: 3,
    category_order: [] as string[]
  });
  const [itemCategories, setItemCategories] = useState<ItemCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [selectedTableNumber, setSelectedTableNumber] = useState<string | null>(null);
  const [kitchenSendOpen, setKitchenSendOpen] = useState(false);
  const [kitchenSending, setKitchenSending] = useState(false);
  const kitchenDraftRef = useRef<ReturnType<typeof buildCounterKitchenOrder> | null>(null);

  const sendCounterToKitchen = async () => {
    if (kitchenSending || !adminId || !operatingBranchId || !selectedTableNumber || isEditMode || isAllBranchesView) return;
    if (!navigator.onLine) {
      toast({ title: 'Connect before sending', description: 'Your cart is unchanged. Kitchen sending requires an online connection.', variant: 'destructive' });
      return;
    }
    const license = checkOfflineLicenseStatus();
    if (!license.isValid) {
      toast({ title: 'Subscription verification required', variant: 'destructive' });
      return;
    }
    setKitchenSending(true);
    try {
      if (!kitchenDraftRef.current) {
        const { data: last, error } = await supabase.from('table_orders').select('order_number')
          .eq('admin_id', adminId).order('order_number', { ascending: false }).limit(1).maybeSingle();
        if (error) throw error;
        kitchenDraftRef.current = buildCounterKitchenOrder({
          id: crypto.randomUUID(), adminId, branchId: operatingBranchId,
          tableNumber: selectedTableNumber, orderNumber: (last?.order_number || 0) + 1,
        }, cart, gstSettings);
      }
      const draft = kitchenDraftRef.current;
      // Retain the original id and payload on retries after an uncertain network response.
      const { error } = await supabase.from('table_orders').insert(draft);
      if (error) {
        const { data: existing, error: readError } = await supabase.from('table_orders').select('id')
          .eq('id', draft.id).eq('admin_id', adminId).maybeSingle();
        if (readError || !existing) throw error;
      }
      // Table occupancy is ancillary: failure must never cause a duplicate kitchen order.
      if (selectedTableId) {
        const { error: tableError } = await supabase.from('tables').update({ status: 'occupied' })
          .eq('id', selectedTableId).eq('admin_id', adminId);
        if (tableError) sonnerToast.warning('Order saved; table status could not update');
      }
      const tableNumber = draft.table_number;
      kitchenDraftRef.current = null;
      setCart([]);
      setKitchenSendOpen(false);
      toast({ title: 'Order sent to kitchen', description: 'Not paid yet. Complete this order in Table Billing. Kitchen auto-print must be on for a ticket.' });
      navigate(seatCheckoutUrl(tableNumber, null));
    } catch (error) {
      toast({ title: 'Kitchen sending not confirmed', description: error instanceof Error ? error.message : 'Retry this order before editing the cart.', variant: 'destructive' });
    } finally {
      setKitchenSending(false);
    }
  };

  // Food Aggregators Integration
  const [orderChannel, setOrderChannel] = useState<'store' | 'zomato' | 'swiggy'>('store');
  const [aggregatorDialogOpen, setAggregatorDialogOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [incomingOrders, setIncomingOrders] = useState<any[]>([]);



  const handleChannelChange = (channel: 'store' | 'zomato' | 'swiggy') => {
    setOrderChannel(channel);
    setCart(prev => prev.map(item => {
      const originalPrice = (item as any).store_price !== undefined ? (item as any).store_price : item.price;
      const newPrice = getChannelPrice({ ...item, price: originalPrice }, channel);
      return {
        ...item,
        store_price: originalPrice,
        price: newPrice
      };
    }));
  };

  const parsePasteOrder = () => {
    if (!pasteText.trim()) {
      toast({
        title: 'Empty Text',
        description: 'Please paste some order text first.',
        variant: 'destructive'
      });
      return;
    }

    try {
      const text = pasteText;
      let channel: 'zomato' | 'swiggy' = 'zomato';
      if (/swiggy/i.test(text)) {
        channel = 'swiggy';
      }

      // Extract Order ID
      let orderId = 'ONLINE-' + Math.floor(100000 + Math.random() * 900000);
      // Search a short, whitespace-collapsed copy so odd spacing can never stall the register.
      const idMatch = orderIdSearchText(text).match(/(?:order ?(?:id|#)?|#) ?:? ?([a-z0-9-]{1,40})/i);
      if (idMatch && idMatch[1]) {
        orderId = idMatch[1].trim().toUpperCase();
      }

      // Set order type and channel
      setOrderChannel(channel);

      // Extract items
      // Bounded, whitespace-collapsed lines: a malformed paste can never stall the register.
      const lines = boundedLines(text, 500, 160);
      const parsedItems: Array<{ name: string; quantity: number }> = [];

      lines.forEach(line => {
        const cleaned = line.trim();
        if (!cleaned) return;

        // Pattern 1: "1 x Veg Biryani"
        let match = cleaned.match(/^(\d+(?:\.\d+)?)\s*[x*]\s*(.+)$/i);
        if (match) {
          parsedItems.push({
            name: match[2].trim(),
            quantity: parseFloat(match[1])
          });
          return;
        }

        // Pattern 2: "Veg Biryani x 2"
        match = cleaned.match(/^(.+?)\s*[x*]\s*(\d+(?:\.\d+)?)$/i);
        if (match) {
          parsedItems.push({
            name: match[1].trim(),
            quantity: parseFloat(match[2])
          });
          return;
        }

        // Pattern 3: "Veg Biryani - Qty: 2"
        match = cleaned.match(/^(.+?)\s*[-((]?\s*qty\s*(?::\s*)?(\d+(?:\.\d+)?)\s*\)?$/i);
        if (match) {
          parsedItems.push({
            name: match[1].trim(),
            quantity: parseFloat(match[2])
          });
          return;
        }

        // Pattern 4: "2 Veg Biryani"
        match = cleaned.match(/^(\d+)\s+([a-zA-Z\s]+)$/);
        if (match) {
          parsedItems.push({
            name: match[2].trim(),
            quantity: parseFloat(match[1])
          });
          return;
        }
      });

      if (parsedItems.length === 0) {
        toast({
          title: 'Parsing Failed',
          description: 'Could not find any items in the pasted text. Please check format.',
          variant: 'destructive'
        });
        return;
      }

      const matchedItems: Array<{ item: Item; qty: number }> = [];
      const unmatchedItems: string[] = [];

      parsedItems.forEach(pi => {
        const nameToMatch = pi.name.toLowerCase();
        let found = items.find(it => (it.name || '').toLowerCase() === nameToMatch);
        if (!found) {
          found = items.find(it => 
            (it.name || '').toLowerCase().includes(nameToMatch) || 
            nameToMatch.includes((it.name || '').toLowerCase())
          );
        }

        if (found) {
          matchedItems.push({ item: found, qty: pi.quantity });
        } else {
          unmatchedItems.push(`${pi.quantity}x ${pi.name}`);
        }
      });

      if (matchedItems.length === 0) {
        toast({
          title: 'No Matching Items',
          description: `Found ${parsedItems.length} items but none matched your menu items.`,
          variant: 'destructive'
        });
        return;
      }

      setCart(prev => {
        const matchedIds = matchedItems.map(m => m.item.id);
        const filtered = prev.filter(c => !matchedIds.includes(c.id));
        
        const newCartItems = matchedItems.map(mi => {
          const storePrice = mi.item.price;
          const channelPrice = getChannelPrice(mi.item, channel);
          return {
            ...mi.item,
            store_price: storePrice,
            price: channelPrice,
            quantity: mi.qty
          };
        });
        return [...filtered, ...newCartItems];
      });

      handleChannelChange(channel);

      if (unmatchedItems.length > 0) {
        toast({
          title: 'Order Imported (Partial)',
          description: `Imported ${matchedItems.length} items to cart. Unmatched items: ${unmatchedItems.join(', ')}`,
        });
      } else {
        toast({
          title: '✅ Order Imported!',
          description: `Imported ${matchedItems.length} items from ${channel.toUpperCase()} order ${orderId} successfully!`,
        });
      }

      setPasteText('');
      setAggregatorDialogOpen(false);
    } catch (e: any) {
      toast({
        title: 'Error Parsing Order',
        description: e.message || 'An error occurred during parsing.',
        variant: 'destructive'
      });
    }
  };

  const acceptOrderToKDS = async (order: any) => {
    try {
      const now = new Date();
      const billNumber = `BILL-ONLINE-${order.orderId}`;
      const validCartItems: CartItem[] = [];

      order.items.forEach((oi: any) => {
        const nameLower = oi.name.toLowerCase();
        let dbItem = items.find(it => (it.name || '').toLowerCase() === nameLower);
        if (!dbItem) {
          dbItem = items.find(it => (it.name || '').toLowerCase().includes(nameLower) || nameLower.includes((it.name || '').toLowerCase()));
        }

        if (dbItem) {
          const basePrice = getChannelPrice(dbItem, order.channel);
          validCartItems.push({
            ...dbItem,
            price: basePrice,
            store_price: dbItem.price,
            quantity: oi.quantity
          });
        }
      });

      if (validCartItems.length === 0) {
        toast({
          title: 'Order Acceptance Failed',
          description: 'None of the items in this order matched your database items.',
          variant: 'destructive'
        });
        return;
      }

      const orderSubtotal = validCartItems.reduce((sum, item) => {
        const baseValue = item.base_value || 1;
        return sum + (item.quantity / baseValue) * item.price;
      }, 0);

      const billPayload: any = {
        bill_no: billNumber,
        total_amount: orderSubtotal,
        discount: 0,
        payment_mode: 'other',
        payment_details: { online: orderSubtotal },
        additional_charges: [],
        created_by: profile?.user_id,
        admin_id: adminProfileId,
        branch_id: operatingBranchId || null,
        date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
        service_status: 'pending',
        kitchen_status: 'preparing',
        status_updated_at: now.toISOString(),
        table_no: null,
        round_off: 0,
        order_type: 'parcel',
        channel: order.channel
      };

      await saveBillToDatabase(billPayload, validCartItems, billNumber);

      toast({
        title: `✅ Accepted ${order.channel === 'zomato' ? 'Zomato' : 'Swiggy'} Order!`,
        description: `Order ${order.orderId} sent directly to KDS.`,
      });

      setIncomingOrders(prev => prev.filter(o => o.id !== order.id));
    } catch (err: any) {
      console.error('Accept online order error:', err);
      toast({
        title: 'Error accepting order',
        description: err.message || 'Failed to send order to KDS',
        variant: 'destructive'
      });
    }
  };

  // Real-time listener for incoming Food Aggregator Webhook orders
  useEffect(() => {
    const adminId = adminProfileId;
    if (!adminId) return;

    // Fetch initial pending orders
    const fetchPendingOrders = async () => {
      let query = supabase
        .from('online_orders')
        .select('*')
        .eq('admin_id', adminId)
        .eq('status', 'pending');
        
      if (operatingBranchId) {
        query = query.eq('branch_id', operatingBranchId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });
      if (!error && data) {
        setIncomingOrders(data.map(d => ({
          id: d.id,
          orderId: d.order_id,
          channel: d.channel,
          customerName: d.customer_name || 'Online Customer',
          items: d.items,
          total: d.total,
          time: new Date(d.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
        })));
      }
    };
    
    fetchPendingOrders();

    // Subscribe to new incoming orders
    const channel = supabase.channel('online_orders_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'online_orders',
          filter: `admin_id=eq.${adminId}`
        },
        (payload) => {
          const newRow = payload.new;
          if (operatingBranchId && newRow.branch_id && newRow.branch_id !== operatingBranchId) return;
          
          const mappedOrder = {
            id: newRow.id,
            orderId: newRow.order_id,
            channel: newRow.channel,
            customerName: newRow.customer_name || 'Online Customer',
            items: newRow.items,
            total: newRow.total,
            time: 'Just now'
          };
          
          setIncomingOrders(prev => [mappedOrder, ...prev]);
          
          toast({
            title: `🔔 New ${newRow.channel.toUpperCase()} Order!`,
            description: `${mappedOrder.customerName} ordered (${mappedOrder.items.length} items) - ₹${mappedOrder.total}`,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile, operatingBranchId]);

  const [whatsappEnabled, setWhatsappEnabled] = useState(false);
  const [quickBillEnabled, setQuickBillEnabled] = useState(false);
  const [whatsappShareMode, setWhatsappShareMode] = useState<'text' | 'image'>('text');
  const [allowVoidBills, setAllowVoidBills] = useState(true);
  const [khataEnabled, setKhataEnabled] = useState(false);
  const [showOrderType, setShowOrderType] = useState(false);
  const [defaultOrderType, setDefaultOrderType] = useState<'dine_in' | 'parcel' | undefined>(undefined);
  const branchKey = (base: string) => operatingBranchId ? `${base}_${operatingBranchId}` : base;
  
  const [calciEnabled, setCalciEnabled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Loyalty: fetched when customer phone resolves
  const [loyaltyPoints, setLoyaltyPoints] = useState(0);
  const [loyaltyRedeemActive, setLoyaltyRedeemActive] = useState(false);
  // Petty cash quick-add dialog
  const [pettyCashOpen, setPettyCashOpen] = useState(false);

  // Calci shortcodes: code -> itemId (e.g. '1' -> 'item-abc')
  const [calciShortcodes, setCalciShortcodes] = useState<Record<string, string>>(() => {
    try {
      const branchKey = operatingBranchId ? `hotel_pos_calci_shortcodes_${operatingBranchId}` : 'hotel_pos_calci_shortcodes';
      const s = localStorage.getItem(branchKey) || localStorage.getItem('hotel_pos_calci_shortcodes');
      const parsed = s ? JSON.parse(s) : {};
      return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
    } catch { return {}; }
  });

  // Inverted map: itemId -> quick code string (for badge display)
  const itemCodeMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const [code, id] of Object.entries(calciShortcodes)) m.set(id, code);
    return m;
  }, [calciShortcodes]);

  // Fetch loyalty points whenever the payment dialog resolves a customer
  // We listen to the global 'pending_customer_phone' to resolve loyalty
  const fetchLoyaltyForPhone = React.useCallback(async (phone: string) => {
    if (!phone || !adminProfileId) return;
    const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
    const { data } = await supabase
      .from('customers')
      .select('loyalty_points')
      .eq('admin_id', adminProfileId)
      .ilike('phone', `%${cleanPhone.slice(-10)}`)
      .limit(1)
      .maybeSingle();
    if (data?.loyalty_points) {
      setLoyaltyPoints(Number(data.loyalty_points));
    } else {
      setLoyaltyPoints(0);
    }
  }, [adminProfileId]);

  // Auto-seed quick keys on items load so Quick Mode works without visiting Settings
  useEffect(() => {
    if (items.length > 0 && adminProfileId) {
      syncAllMissingCalciQuickKeys(items, adminProfileId, operatingBranchId).then(updated => {
        if (updated && Object.keys(updated).length > 0) {
          setCalciShortcodes(updated);
        }
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, adminProfileId, operatingBranchId]);
  const [appBillingMode, setAppBillingMode] = useState<'pos' | 'calci'>(() => {
    return (localStorage.getItem(branchKey('hotel_pos_default_billing_mode')) as 'pos' | 'calci') || 'pos';
  });
  const [calciInput, setCalciInput] = useState('');
  const [isCalciStretched, setIsCalciStretched] = useState(() => {
    return localStorage.getItem(branchKey('hotel_pos_calci_stretched')) === 'true';
  });
  const toggleCalciFullScreen = () => {
    const next = !isCalciStretched;
    setIsCalciStretched(next);
    localStorage.setItem(branchKey('hotel_pos_calci_stretched'), String(next));
  };
  // Refs for full-screen calci height calculation
  const calciWrapperRef = useRef<HTMLDivElement>(null);
  const calciToolbarRef = useRef<HTMLDivElement>(null);
  const [calciMode, setCalciMode] = useState<'num' | 'quick'>(() => {
    return (localStorage.getItem(branchKey('hotel_pos_default_calci_mode')) as 'num' | 'quick') || 'num';
  });

  // Full-screen keypad: stretch from the wrapper's top edge to the bottom bar (measured, not guessed).
  useFillToBottom(calciWrapperRef, calciEnabled && appBillingMode === 'calci' && isCalciStretched);

  const [recentCalciPrices, setRecentCalciPrices] = useState<number[]>(() => {
    try {
      const p = localStorage.getItem('hotel_pos_recent_calci_prices');
      return p ? JSON.parse(p) : [40, 60, 100, 150];
    } catch {
      return [40, 60, 100, 150];
    }
  });

  const [parkedCarts, setParkedCarts] = useState<ParkedCart[]>(() => loadParked());
  const [parkedOpen, setParkedOpen] = useState(false);
  const heldBillCount = parkedCarts.length;
  const updateParked = (next: ParkedCart[]) => { setParkedCarts(next); saveParked(next); };
  const parkCurrentCart = (note: string) => {
    const live = cart.filter(i => i.quantity > 0);
    if (live.length === 0) return false;
    if (parkedCarts.length >= MAX_PARKED) {
      toast({ title: 'Parking full', description: `Only ${MAX_PARKED} bills can be parked. Recall or delete one first.`, variant: 'destructive' });
      return false;
    }
    const tableLabel = selectedTableNumber ? `Table ${selectedTableNumber}` : '';
    updateParked(addParked(parkedCarts, live, note.trim() || tableLabel, Date.now(), { id: selectedTableId, number: selectedTableNumber }));
    setCart([]);
    setLoyaltyPoints(0); setLoyaltyRedeemActive(false);
    setSelectedTableId(null);
    setSelectedTableNumber(null);
    toast({ title: 'Bill parked', description: note.trim() ? `"${note.trim().slice(0, 40)}" is on hold.` : 'Cart is on hold. Press F8 to see parked bills.' });
    return true;
  };
  const recallParkedCart = (id: string) => {
    const entry = parkedCarts.find(p => p.id === id);
    if (!entry) return;
    let next = removeParked(parkedCarts, id);
    const live = cart.filter(i => i.quantity > 0);
    if (live.length > 0) next = addParked(next, live, selectedTableNumber ? `Table ${selectedTableNumber}` : 'Swapped bill', Date.now(), { id: selectedTableId, number: selectedTableNumber });
    updateParked(next);
    setCart(entry.items as CartItem[]);
    setSelectedTableId(entry.tableId ?? null);
    setSelectedTableNumber(entry.tableNumber ?? null);
    setParkedOpen(false);
    toast({ title: 'Bill recalled', description: live.length > 0 ? 'Previous cart was parked so nothing is lost.' : `${entry.note || 'Parked bill'} is back in the cart.` });
  };

  const [autoPrintEnabledState, setAutoPrintEnabledState] = useState<boolean>(() => {
    return (localStorage.getItem(operatingBranchId ? `hotel_pos_auto_print_${operatingBranchId}` : 'hotel_pos_auto_print') ?? localStorage.getItem('hotel_pos_auto_print')) !== 'false';
  });

  // Web Audio API Chime Synthesizer (Works 100% Offline on All Devices)
  const playCompletionChime = () => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();

      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(523.25, ctx.currentTime);
      gain1.gain.setValueAtTime(0.15, ctx.currentTime);
      gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(ctx.currentTime);
      osc1.stop(ctx.currentTime + 0.25);

      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(659.25, ctx.currentTime + 0.08);
      gain2.gain.setValueAtTime(0.2, ctx.currentTime + 0.08);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(ctx.currentTime + 0.08);
      osc2.stop(ctx.currentTime + 0.45);
    } catch (e) {
      console.warn('Audio chime error:', e);
    }
  };
  const [gstSettings, setGstSettings] = useState<{
    enabled: boolean;
    gstin: string;
    isComposition: boolean;
    taxRatesMap: Record<string, { rate: number; name: string; cess: number; hsn_code: string }>;
  }>({ enabled: false, gstin: '', isComposition: false, taxRatesMap: {} });
  const syncChannelRef = useRef<any>(null);
  const calciInputRef = useRef<HTMLInputElement>(null);
  const fastCashPendingRef = useRef(false);
  const paymentInFlightRef = useRef(false);
  const [counterBusy, setCounterBusy] = useState(false);

  useEffect(() => {
    if (appBillingMode === 'calci') {
      // Use multiple timeouts for reliability on mobile browsers
      // Some mobile browsers need a longer delay to open the keyboard
      const t1 = setTimeout(() => calciInputRef.current?.focus(), 50);
      const t2 = setTimeout(() => {
        if (calciInputRef.current && document.activeElement !== calciInputRef.current) {
          calciInputRef.current.focus();
          calciInputRef.current.click(); // Some mobile browsers need click to open keyboard
        }
      }, 300);
      return () => { clearTimeout(t1); clearTimeout(t2); };
    }
  }, [appBillingMode]);

  // Setup Global Sync Channel for Cross-Device updates
  useEffect(() => {
    const channel = supabase.channel('pos-global-sync', {
      config: { broadcast: { self: true } }
    }).subscribe();

    syncChannelRef.current = channel;

    // Seed bill counter from DB on first use (prevents 0001 on new device)
    const adminId = adminProfileId;
    initBillCounter(adminId, operatingBranchId).catch(console.warn);

    return () => { supabase.removeChannel(channel); };
  }, []);

  // Safety check: close payment dialog if cart is empty
  useEffect(() => {
    if (cart.length === 0) {
      setPaymentDialogOpen(false);
    }
    // Fast Cash: if calciInput was submitted and we're waiting for cart to update, now execute payment
    if (fastCashPendingRef.current && cart.filter(i => i.quantity > 0).length > 0) {
      fastCashPendingRef.current = false;
      // Use setTimeout(0) to let React finish rendering so getTotalAmount reads the updated cart
      setTimeout(() => executeFastCash(), 0);
    }
  }, [cart]);

  // Desktop & Laptop Fast Billing Keyboard Shortcuts (F1 - F8)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.key.startsWith('F') || e.key.length > 3) return;

      switch (e.key) {
        case 'F1':
          e.preventDefault();
          {
            const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
            if (searchInput) {
              searchInput.focus();
              searchInput.select();
            }
          }
          break;
        case 'F2':
          e.preventDefault();
          setAppBillingMode('pos');
          toast({ title: '⚡ Mode Switched', description: 'Standard POS Mode (F2)' });
          break;
        case 'F3':
          e.preventDefault();
          setAppBillingMode('calci');
          toast({ title: '🧮 Mode Switched', description: 'Calci Mode (F3)' });
          break;
        case 'F4':
          e.preventDefault();
          if (cart.length > 0) {
            setCart([]);
            setDiscount(0);
            
            toast({ title: '🧹 Cart Cleared', description: 'Ready for new bill (F4)' });
          }
          break;
        case 'F5':
        case 'F6':
          e.preventDefault();
          if (cart.filter(i => i.quantity > 0).length > 0) {
            setPaymentDialogOpen(true);
          } else {
            toast({ title: 'Cart Empty', description: 'Add items before checkout', variant: 'destructive' });
          }
          break;
        case 'F8':
          e.preventDefault();
          if (cart.some(i => i.quantity > 0)) parkCurrentCart('');
          else setParkedOpen(o => !o);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [cart, toast, parkedCarts]);
  const [billSettings, setBillSettings] = useState<{
    shopName: string;
    address: string;
    contactNumber: string;
    logoUrl: string;
    facebook: string;
    showFacebook?: boolean;
    instagram: string;
    showInstagram?: boolean;
    whatsapp: string;
    showWhatsapp?: boolean;
    printerWidth: '58mm' | '80mm';
    auto_connect_printer?: boolean;
    printer_name?: string;
    qrPaymentEnabled?: boolean;
    receiptQrEnabled?: boolean;
    receiptQrType?: string;
    upiId?: string;
    upiName?: string;
    telegram?: string;
    billBottomText?: string;
    billFontFamily?: string;
    billFontScale?: number;
  } | null>(null);

  // ── Broadcast cart state to Customer Pole Display (BroadcastChannel + Supabase) ──
  const broadcastToPole = useCallback((status: 'IDLE' | 'ACTIVE' | 'PAYING' | 'SETTLED') => {
    const cartItems = cart.filter(i => i.quantity > 0).map(i => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
      originalPrice: (i as any).original_price,
      total: i.price * i.quantity,
    }));
    const subtotal    = cartItems.reduce((s, i) => s + i.total, 0);
    const discountAmt = discount;

    // Accurate GST computation (mirrors CompletePaymentDialog logic)
    let runningTax = 0;
    if (gstSettings.enabled) {
      runningTax = cart.filter(i => i.quantity > 0).reduce((acc, item) => {
        const taxRateId = (item as any).tax_rate_id;
        const rateInfo  = taxRateId ? gstSettings.taxRatesMap[taxRateId] : null;
        const rate      = rateInfo?.rate ?? 0;
        const lineTotal = item.price * item.quantity;
        return acc + (lineTotal * (rate / (gstSettings.isComposition ? 1 : 100)));
      }, 0);
    }
    const grandTotal = Math.max(0, subtotal - discountAmt + runningTax);

    // Real UPI & shop name from DB settings (with localStorage fallback)
    const effectiveUpiId =
      (billSettings as any)?.upiId ||
      (shopSettings as any)?.upi_id ||
      localStorage.getItem('hotel_pos_upi_id') ||
      undefined;
    const effectiveShopName =
      billSettings?.shopName ||
      (shopSettings as any)?.shop_name ||
      (profile as any)?.hotel_name ||
      'ZenPOS';

    const msg = {
      type: 'CART_UPDATE' as const,
      cart: cartItems,
      subtotal,
      discount: discountAmt,
      tax: runningTax,
      grandTotal,
      upiId: effectiveUpiId,
      shopName: effectiveShopName,
      happyHour: activeHappyHourRule ? { name: activeHappyHourRule.name, percent: activeHappyHourRule.discount_percent } : undefined,
      status,
    };

    // 1. Same-device instant update (BroadcastChannel)
    poleChannelRef.current?.postMessage(msg);
    // 2. Cross-device via Supabase Realtime
    supabasePoleChannelRef.current?.send({ type: 'broadcast', event: 'CART_UPDATE', payload: msg });
    // 3. Persist for secondary windows on same device
    try { localStorage.setItem('zenpos_active_pole_state', JSON.stringify(msg)); } catch { /* ignore */ }
  }, [cart, discount, gstSettings, billSettings, shopSettings, operatingBranchId, profile, activeHappyHourRule]);

  // Broadcast on every cart change
  useEffect(() => {
    broadcastToPole(cart.length > 0 ? 'ACTIVE' : 'IDLE');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, discount]);

  // Printer error dialog state
  const [printerErrorOpen, setPrinterErrorOpen] = useState(false);
  const [printerErrorMessage, setPrinterErrorMessage] = useState('');
  const [isRetryingPrint, setIsRetryingPrint] = useState(false);
  const pendingPaymentRef = useRef<{
    paymentData: any;
    billPayload: any;
    billItems: any[];
    printData: PrintData;
    validCart: CartItem[];
  } | null>(null);
  const retryKOTRef = useRef<(() => Promise<unknown>) | null>(null);

  // Enable real-time updates
  useRealTimeUpdates();

  // Listen for custom real-time events
  useEffect(() => {
    const handleItemsUpdate = () => {
      fetchItems();
    };
    const handleCategoriesUpdate = () => {
      fetchItemCategories();
      fetchDisplaySettings();
    };
    const handlePaymentsUpdate = () => {
      fetchPaymentTypes();
    };
    const handleAdditionalChargesUpdate = () => {
      console.log('Additional charges updated, refreshing...');
      fetchAdditionalCharges();
    };
    const handleShopSettingsUpdate = () => {
      console.log('Shop settings updated, refreshing...');
      fetchShopSettings();
    };
    const handleDisplaySettingsUpdate = () => {
      console.log('Display settings updated, refreshing...');
      fetchDisplaySettings();
    };

    window.addEventListener('items-updated', handleItemsUpdate);
    window.addEventListener('categories-updated', handleCategoriesUpdate);
    window.addEventListener('payment-types-updated', handlePaymentsUpdate);
    window.addEventListener('additional-charges-updated', handleAdditionalChargesUpdate);
    window.addEventListener('shop-settings-updated', handleShopSettingsUpdate);
    window.addEventListener('display-settings-updated', handleDisplaySettingsUpdate);

    return () => {
      window.removeEventListener('items-updated', handleItemsUpdate);
      window.removeEventListener('categories-updated', handleCategoriesUpdate);
      window.removeEventListener('payment-types-updated', handlePaymentsUpdate);
      window.removeEventListener('additional-charges-updated', handleAdditionalChargesUpdate);
      window.removeEventListener('shop-settings-updated', handleShopSettingsUpdate);
      window.removeEventListener('display-settings-updated', handleDisplaySettingsUpdate);
    };
  }, []);

  // Fetch functions defined before useEffect
  const fetchItems = async () => {
    if (!adminId) { setLoading(false); return; }
    let loadedFromCache = false;
    try {
      // 1. FAST PATH: Load from IndexedDB and DataCache instantly for zero lag
      const { offlineManager } = await import('@/utils/offlineManager');
      const { dataCache } = await import('@/utils/cacheUtils');
      
      const effectiveBranchId = isAllBranchesView ? null : (branchFilterId || operatingBranchId);
      const cacheKey = `items_${adminId}_${effectiveBranchId || 'all'}`;

      let cachedItems = await offlineManager.getCachedItems(adminId, effectiveBranchId);
      if (!cachedItems || cachedItems.length === 0) {
        cachedItems = dataCache.get<any[]>(cacheKey) || [];
      }
      
      if (cachedItems && cachedItems.length > 0) {
        const sortedData = cachedItems
          .filter((i: any) => i.is_active && i.is_saleable !== false)
          .sort((a: any, b: any) => {
            const orderA = a.display_order ?? 9999;
            const orderB = b.display_order ?? 9999;
            if (orderA !== orderB) return orderA - orderB;
            return (a.name || '').localeCompare(b.name || '');
          });
        setItems(sortedData);
        loadedFromCache = true;
        setLoading(false);
      }

      // 2. SYNC PATH: Fetch latest from network if online
      let query = supabase
        .from('items')
        .select('*')
        .eq('admin_id', adminId)
        .eq('is_active', true);

      if (effectiveBranchId) {
        query = query.eq('branch_id', effectiveBranchId);
      }

      const { data, error } = await query;
      
      if (!error && data) {
        // Filter saleable items client-side (default true)
        const saleableData = data.filter((item: any) => item.is_saleable !== false);

        // Sort by display_order client-side
        const sortedData = saleableData.sort((a: any, b: any) => {
          const orderA = a.display_order ?? 9999;
          const orderB = b.display_order ?? 9999;
          if (orderA !== orderB) return orderA - orderB;
          return (a.name || '').localeCompare(b.name || '');
        });

        const mappedData = sortedData.map((item: any) => ({
          ...item,
          image_url: item.image_url ? getCDNUrl(item.image_url) : item.image_url
        }));

        setItems(mappedData as Item[]);
        dataCache.set(cacheKey, mappedData);
        await offlineManager.cacheItems(mappedData);
      }
    } catch (error) {
      console.warn('Error fetching items from network (offline fallback active):', error);
      // Only toast error if we have ZERO items in cache
      if (!loadedFromCache) {
        toast({
          title: "Offline Mode",
          description: "Could not connect to server. Please connect to internet to load items.",
          variant: "destructive"
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentTypes = async () => {
    if (!adminId) return;
    try {
      const { offlineManager } = await import('@/utils/offlineManager');
      const cached = await offlineManager.getCachedPaymentTypes(adminId, operatingBranchId);
      if (cached && cached.length > 0) {
        setPaymentTypes(cached);
        if (!isEditMode) {
          const defaultPayment = cached.find(p => p.is_default);
          if (defaultPayment) setSelectedPayment(defaultPayment.payment_type);
          else setSelectedPayment(cached[0].payment_type);
        }
      }

      let query = (supabase as any)
        .from('payments')
        .select('*')
        .eq('admin_id', adminId)
        .eq('is_disabled', false);

      if (operatingBranchId) {
        query = query.eq('branch_id', operatingBranchId);
      }

      const { data, error } = await query.order('payment_type');
      if (!error && data) {
        const types = data || [];
        setPaymentTypes(types);
        await offlineManager.cachePaymentTypes(types);

        if (!isEditMode) {
          const defaultPayment = types.find(p => p.is_default);
          if (defaultPayment) {
            setSelectedPayment(defaultPayment.payment_type);
          } else if (types.length > 0) {
            setSelectedPayment(types[0].payment_type);
          }
        }
      }
    } catch (error) {
      console.warn('Error fetching payment types (offline mode):', error);
    }
  };

  const fetchAdditionalCharges = async () => {
    if (!adminId) return;
    try {
      const { offlineManager } = await import('@/utils/offlineManager');
      const cached = await offlineManager.getCachedAdditionalCharges(adminId, operatingBranchId);
      if (cached && cached.length > 0) {
        setAdditionalCharges(cached);
      }

      let query = (supabase as any)
        .from('additional_charges')
        .select('*')
        .eq('admin_id', adminId)
        .eq('is_active', true);

      if (operatingBranchId) {
        query = query.eq('branch_id', operatingBranchId);
      }

      const { data, error } = await query.order('name');
      if (!error && data) {
        setAdditionalCharges(data || []);
        await offlineManager.cacheAdditionalCharges(data || []);
      }
    } catch (error) {
      console.warn('Error fetching additional charges (offline mode):', error);
    }
  };

  const fetchDisplaySettings = async () => {
    if (!profile?.user_id) return;
    try {
      const { offlineManager } = await import('@/utils/offlineManager');
      const cached = await offlineManager.getCachedDisplaySettings(profile.user_id);
      if (cached) {
        setDisplaySettings({
          items_per_row: cached.items_per_row,
          category_order: cached.category_order || []
        });
      }

      const { data, error } = await supabase
        .from('display_settings')
        .select('*')
        .eq('user_id', profile.user_id)
        .maybeSingle();

      if (!error && data) {
        setDisplaySettings({
          items_per_row: data.items_per_row,
          category_order: data.category_order || []
        });
        await offlineManager.cacheDisplaySettings(profile.user_id, data);
      }
    } catch (error) {
      console.warn('Error fetching display settings (offline mode):', error);
    }
  };

  const fetchItemCategories = async () => {
    if (!adminId) return;
    try {
      const { offlineManager } = await import('@/utils/offlineManager');
      const cached = await offlineManager.getCachedCategories(adminId, operatingBranchId);
      if (cached && cached.length > 0) {
        setItemCategories(cached);
      }

      let catQ = supabase
        .from('item_categories')
        .select('*')
        .eq('admin_id', adminId)
        .eq('is_deleted', false);
      if (branchFilterId) catQ = catQ.eq('branch_id', branchFilterId);
      const { data, error } = await catQ.order('name');
      if (!error && data) {
        setItemCategories(data || []);
        await offlineManager.cacheCategories(data || []);
      }
    } catch (error) {
      console.warn('Error fetching categories (offline mode):', error);
    }
  };

  // Cache-first shop settings loading
  const loadShopSettingsFromCache = () => {
    const headerKey = operatingBranchId ? `hotel_pos_bill_header_${operatingBranchId}` : 'hotel_pos_bill_header';
    const saved = localStorage.getItem(headerKey) ?? localStorage.getItem('hotel_pos_bill_header');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setBillSettings({
          shopName: parsed.shopName || '',
          address: parsed.address || '',
          contactNumber: parsed.contactNumber || '',
          logoUrl: parsed.logoUrl || '',
          facebook: parsed.facebook || '',
          showFacebook: parsed.showFacebook !== false,
          instagram: parsed.instagram || '',
          showInstagram: parsed.showInstagram !== false,
          whatsapp: parsed.whatsapp || '',
          showWhatsapp: parsed.showWhatsapp !== false,
          printerWidth: parsed.printerWidth || '58mm',
          qrPaymentEnabled: parsed.qrPaymentEnabled || false,
          telegram: parsed.telegram || '',
          receiptQrEnabled: !!parsed.receiptQrEnabled && !!parsed.upiId,
          receiptQrType: parsed.receiptQrType || 'payment',
          upiId: parsed.upiId || '',
          upiName: parsed.upiName || ''
        });
        setWhatsappEnabled(parsed.whatsappEnabled || parsed.whatsappBillShareEnabled || false);
        setKhataEnabled(parsed.khataEnabled || false);
        setQuickBillEnabled(parsed.quickBillEnabled || false);
        setWhatsappShareMode(parsed.whatsappShareMode === 'image' ? 'image' : 'text');
        setShowOrderType(parsed.showOrderType || false);
        if (parsed.defaultOrderType === 'dine_in' || parsed.defaultOrderType === 'parcel') {
          setDefaultOrderType(parsed.defaultOrderType);
        }
      } catch (e) { /* ignore */ }
    }
  };

  // Fetch shop settings from Supabase (background sync)
  const fetchShopSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      // shop_settings.user_id stores the Auth UID, not the Profile UUID
      // For sub-users, resolve the parent admin's Auth UID
      let targetAuthId = user.id;
      if (profile?.role === 'user' && profile.admin_id) {
        const { data: parentProfile } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('id', profile.admin_id)
          .single();
        if (parentProfile?.user_id) {
          targetAuthId = parentProfile.user_id;
        }
      }

      let query = supabase
        .from('shop_settings')
        .select('*')
        .eq('user_id', targetAuthId);

      if (operatingBranchId) {
        query = query.eq('branch_id', operatingBranchId);
      } else {
        query = query.is('branch_id', null);
      }

      let { data, error } = await query.maybeSingle();

      // Fallback: main branch or any branch
      if (!data && !error) {
        const { data: mainBranch } = await supabase
          .from('branches')
          .select('id')
          .eq('admin_id', adminId)
          .eq('is_main', true)
          .maybeSingle();

        if (mainBranch?.id) {
          const { data: fallbackData } = await supabase
            .from('shop_settings')
            .select('*')
            .eq('user_id', targetAuthId)
            .eq('branch_id', mainBranch.id)
            .maybeSingle();
          data = fallbackData;
        }

        if (!data) {
          const { data: anyData } = await supabase
            .from('shop_settings')
            .select('*')
            .eq('user_id', targetAuthId)
            .order('branch_id', { nullsFirst: false })
            .limit(1)
            .maybeSingle();
          data = anyData;
        }
      }

      if (data) {

        const settings = {
          shopName: (activeBranch?.shop_name && activeBranch.shop_name.trim()) || data.shop_name || '',
          address: (activeBranch?.address && activeBranch.address.trim()) || data.address || '',
          contactNumber: (activeBranch?.contact_number && activeBranch.contact_number.trim()) || data.contact_number || '',
          logoUrl: (activeBranch?.logo_url && activeBranch.logo_url.trim()) || data.logo_url || '',
          facebook: data.facebook || '',
          showFacebook: data.show_facebook,
          instagram: data.instagram || '',
          showInstagram: data.show_instagram,
          whatsapp: data.whatsapp || '',
          showWhatsapp: data.show_whatsapp,
          printerWidth: data.printer_width as '58mm' | '80mm' || '58mm',
          whatsappEnabled: data.whatsapp_bill_share_enabled || false,
          whatsappShareMode: (data as any).whatsapp_share_mode || 'text',
          showOrderType: (data as any).show_order_type || false,
          defaultOrderType: (data as any).default_order_type || undefined,
          qrPaymentEnabled: data.qr_payment_enabled || false,
          telegram: data.telegram || '',
          receiptQrEnabled: !!data.receipt_qr_enabled && !!data.upi_id,
          receiptQrType: data.receipt_qr_type || 'payment',
          upiId: data.upi_id || '',
          upiName: data.upi_name || '',
          billBottomText: data.bill_bottom_text || '',
          billFontFamily: data.bill_font_family || '',
          billFontScale: data.bill_font_scale || 1,
          quickBillEnabled: data.quick_bill_enabled || false,
          khataEnabled: data.khata_billing_enabled || false
        };
        setBillSettings(settings);
        setWhatsappEnabled(data.whatsapp_bill_share_enabled || false);
        setAllowVoidBills((data as any).allow_void_bills !== false);
        setKhataEnabled(data.khata_billing_enabled || false);
        setQuickBillEnabled(data.quick_bill_enabled || false);
        setWhatsappShareMode((data as any).whatsapp_share_mode === 'image' ? 'image' : 'text');
        setShowOrderType((data as any).show_order_type || false);
        const dot = (data as any).default_order_type;
        if (dot === 'dine_in' || dot === 'parcel') setDefaultOrderType(dot); else setDefaultOrderType(undefined);
        const calciFromShopSettings = !!(data as any).calci_billing_enabled;
        const hasPermission = profile?.role === 'admin' || profile?.role === 'super_admin' || profile?.client_permissions?.['calci_billing'] === true || profile?.client_permissions?.['calci_billing_enabled'] === true;
        const isCalciAvailable = calciFromShopSettings && hasPermission;
        setCalciEnabled(isCalciAvailable);
        if (!isCalciAvailable) setAppBillingMode('pos');
        // Update cache
        const headerKey = operatingBranchId ? `hotel_pos_bill_header_${operatingBranchId}` : 'hotel_pos_bill_header';
        localStorage.setItem(headerKey, JSON.stringify(settings));

        // Load GST settings
        if ((data as any).gst_enabled) {
          if (adminId) {
            let ratesQuery = (supabase as any)
              .from('tax_rates')
              .select('id, name, rate, cess_rate, hsn_code')
              .eq('admin_id', adminId)
              .eq('is_active', true);
            if (operatingBranchId) {
              ratesQuery = ratesQuery.or(`branch_id.eq.${operatingBranchId},branch_id.is.null`);
            }
            const { data: rates } = await ratesQuery;
            const taxRatesMap: Record<string, any> = {};
            (rates || []).forEach((r: any) => {
              taxRatesMap[r.id] = { rate: r.rate, name: r.name, cess: r.cess_rate || 0, hsn_code: r.hsn_code || '' };
            });
            setGstSettings({
              enabled: true,
              gstin: (data as any).gstin || '',
              isComposition: (data as any).is_composition_scheme || false,
              taxRatesMap
            });
          }
        } else {
          setGstSettings({ enabled: false, gstin: '', isComposition: false, taxRatesMap: {} });
        }

        return settings;
      } else {
        // No shop_settings found — still check client_permissions for calci access
        if (profile?.client_permissions?.['calci_billing'] === true) {
          setCalciEnabled(true);
        }
      }
      return null;
    } catch (error) {
      console.error('Error fetching shop settings:', error);
      // Even on error, check client_permissions for calci
      if (profile?.client_permissions?.['calci_billing'] === true) {
        setCalciEnabled(true);
      }
      return null;
    }
  };

  useEffect(() => {
    if (!adminId) return;
    fetchItems();
    fetchPaymentTypes();
    fetchAdditionalCharges();
    fetchItemCategories();
    loadShopSettingsFromCache(); // Instant load from cache
    fetchShopSettings();          // Background sync from Supabase
    if (profile?.user_id) {
      fetchDisplaySettings();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adminId, branchFilterId]);

  // Re-fetch shop settings whenever the active branch changes or settings are updated
  useEffect(() => {
    const handleSettingsUpdate = () => {
      loadShopSettingsFromCache();
      fetchShopSettings();
    };
    window.addEventListener('shop-settings-updated', handleSettingsUpdate);
    fetchShopSettings();
    return () => {
      window.removeEventListener('shop-settings-updated', handleSettingsUpdate);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBranch?.id, operatingBranchId]);

  useEffect(() => {

    // Check if we're editing a bill
    const billData = location.state?.bill;
    if (billData) {
      setEditingBill(billData);
      setIsEditMode(true);
      loadBillData(billData.id);
    }

    // Load local settings
    const headerKey = operatingBranchId ? `hotel_pos_bill_header_${operatingBranchId}` : 'hotel_pos_bill_header';
    const savedHeader = localStorage.getItem(headerKey) ?? localStorage.getItem('hotel_pos_bill_header');
    const savedWidth = localStorage.getItem('hotel_pos_printer_width') as '58mm' | '80mm';
    if (savedHeader || savedWidth) {
      setBillSettings({
        ...JSON.parse(savedHeader || '{}'),
        printerWidth: savedWidth || '58mm'
      });
    }
  }, [location.state, profile?.user_id]);

  // Reorder: load latest bill items (skip unavailable) after items catalog is ready
  const reorderConsumedRef = useRef<string | null>(null);
  useEffect(() => {
    const reorderBillId = location.state?.reorderBillId;
    if (!reorderBillId || items.length === 0 || reorderConsumedRef.current === reorderBillId) return;
    reorderConsumedRef.current = reorderBillId;
    (async () => {
      try {
        const { data: billItems, error } = await supabase
          .from('bill_items')
          .select('quantity, price, item_id, item_name_override, billing_type, items(id, name, is_active, price, unit, base_value, quantity_step, stock_quantity)')
          .eq('bill_id', reorderBillId);
        if (error) throw error;
        const catalogById = new Map(items.map(i => [i.id, i]));
        const added: string[] = [];
        const unavailable: string[] = [];
        const newCart: CartItem[] = [];
        for (const bi of (billItems || [])) {
          // Handle calci items (item_id is null)
          if (!bi.item_id || (bi as any).billing_type === 'calci') {
            const calciName = (bi as any).item_name_override || `Item`;
            const tempId = `calci-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            newCart.push({
              id: tempId,
              name: calciName,
              item_name_override: calciName,
              price: Number(bi.price),
              quantity: Number(bi.quantity) || 1,
              is_active: true,
              unit: 'pcs',
              base_value: 1,
              is_tax_inclusive: true,
              tax_rate_id: null,
              store_price: Number(bi.price)
            } as CartItem);
            added.push(calciName);
            continue;
          }
          const catalogItem = catalogById.get(bi.item_id) || (bi as any).items;
          const name = (bi as any).items?.name || 'Item';
          if (!catalogItem || !catalogItem.is_active) { unavailable.push(name); continue; }
          if (catalogItem.stock_quantity !== null && catalogItem.stock_quantity !== undefined && Number(catalogItem.stock_quantity) <= 0) {
            unavailable.push(name); continue;
          }
          newCart.push({ ...(catalogItem as any), price: catalogItem.price, quantity: Number(bi.quantity) || 1 });
          added.push(name);
        }
        if (newCart.length > 0) {
          setCart(newCart);
          toast({ title: 'Reorder loaded', description: `Added ${added.length} item(s) to cart.` });
        }
        if (unavailable.length > 0) {
          toast({
            title: 'Some items unavailable',
            description: `${unavailable.slice(0, 5).join(', ')}${unavailable.length > 5 ? '…' : ''}`,
            variant: 'destructive',
          });
        }
        if (location.state?.customerPhone) {
          try { localStorage.setItem('pending_customer_phone', location.state.customerPhone); } catch {}
        }
      } catch (e) {
        console.error('reorder load failed', e);
        toast({ title: 'Reorder failed', description: 'Could not load previous bill items.', variant: 'destructive' });
      }
    })();
  }, [location.state, items]);

  const loadBillData = async (billId: string) => {
    try {
      console.log('Loading bill data for:', billId);

      // Fetch bill items with item details
      const {
        data: billItems,
        error: billItemsError
      } = await supabase.from('bill_items').select(`
          *,
          items (
            id,
            name,
            price,
            image_url,
            is_active,
            unit,
            base_value,
            quantity_step
          )
        `).eq('bill_id', billId);
      if (billItemsError) {
        console.error('Error fetching bill items:', billItemsError);
        throw billItemsError;
      }
      console.log('Bill items loaded:', billItems);

      // Convert bill items to cart items
      if (billItems && billItems.length > 0) {
        const cartItems: CartItem[] = billItems.map((billItem: BillItem) => {
          const itemData = billItem.items as any;
          // Handle calci items (item_id is null, no joined items data)
          if (!billItem.item_id || !itemData) {
            const calciName = (billItem as any).item_name_override || `Item`;
            const tempId = `calci-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            return {
              id: tempId,
              name: calciName,
              item_name_override: calciName,
              price: billItem.price,
              quantity: billItem.quantity,
              is_active: true,
              unit: 'pcs',
              base_value: 1,
              is_tax_inclusive: true,
              tax_rate_id: null,
              store_price: billItem.price
            };
          }
          return {
            id: itemData.id,
            name: itemData.name,
            price: billItem.price, // Use price from bill item
            image_url: itemData.image_url,
            is_active: itemData.is_active,
            unit: itemData.unit,
            base_value: itemData.base_value,
            quantity_step: itemData.quantity_step,
            quantity: billItem.quantity
          };
        });
        setCart(cartItems.filter(item => item.quantity > 0));
        setDiscount(editingBill?.discount || 0);
        setSelectedPayment(editingBill?.payment_mode || '');
      }
    } catch (error) {
      console.error('Error loading bill data:', error);
      toast({
        title: "Error",
        description: "Failed to load bill data",
        variant: "destructive"
      });
    }
  };

  // Memoized Quick Keys
  const quickKeyItems = useMemo(() => {
    try {
      const shortcodesStr = localStorage.getItem('hotel_pos_calci_shortcodes');
      if (!shortcodesStr) return [];
      const shortcodes = JSON.parse(shortcodesStr);
      const qkArray = [];
      for (const [code, itemId] of Object.entries(shortcodes)) {
        const item = items.find(i => i.id === itemId);
        if (item) {
          qkArray.push({ id: item.id, shortcode: code, name: item.name });
        }
      }
      return qkArray;
    } catch {
      return [];
    }
  }, [items]);

  const itemTrie = useMemo(() => buildItemTrie(items as any[]), [items]);
  const filteredItems = useMemo(() => {
    const hits = itemTrie.search(searchQuery);
    const query = searchQuery.toLowerCase();
    return items.filter(item => {
      const matchesSearch = !hits || hits.has(String(item.id)) || (item.name || '').toLowerCase().includes(query);
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      // Hide out-of-stock items (items with stock_quantity of 0 or less)
      // Items without stock tracking (null/undefined) are still shown
      const isInStock = item.stock_quantity === null || item.stock_quantity === undefined || item.stock_quantity > 0;
      return matchesSearch && matchesCategory && isInStock;
    });
  }, [items, itemTrie, searchQuery, selectedCategory]);
  const addToCart = (item: Item) => {
    if (calciEnabled && appBillingMode === 'calci') {
      // Use calciShortcodes state (always synced with DB + localStorage)
      const shortcodes: Record<string, string> = calciShortcodes;
      
      let shortcodeKey = Object.keys(shortcodes).find(key => shortcodes[key] === item.id);
      
      // Auto-assign next sequential quick key if item has none (override still possible in Settings)
      if (!shortcodeKey) {
        const usedNums = Object.keys(shortcodes).map(k => parseInt(k)).filter(n => !isNaN(n));
        const nextNum = (usedNums.length ? Math.max(...usedNums) : 0) + 1;
        shortcodeKey = nextNum.toString();
        shortcodes[shortcodeKey] = item.id;
        try {
          localStorage.setItem('hotel_pos_calci_shortcodes', JSON.stringify(shortcodes));
        } catch {}
        // Best-effort cloud persist (non-blocking)
        (async () => {
          try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            let targetAuthId = user.id;
            if (profile?.role === 'user' && profile.admin_id) {
              const { data: parentProfile } = await supabase.from('profiles').select('user_id').eq('id', profile.admin_id).maybeSingle();
              if (parentProfile?.user_id) targetAuthId = parentProfile.user_id;
            }
            let existingQuery = supabase.from('shop_settings').select('id').eq('user_id', targetAuthId);
            existingQuery = operatingBranchId ? existingQuery.eq('branch_id', operatingBranchId) : existingQuery.is('branch_id', null);
            const { data: existing } = await existingQuery.maybeSingle();
            if (existing?.id) {
              await supabase.from('shop_settings').update({ calci_shortcodes: shortcodes }).eq('id', existing.id);
            } else {
              await supabase.from('shop_settings').insert({ calci_shortcodes: shortcodes, user_id: targetAuthId, branch_id: operatingBranchId || null });
            }
            syncChannelRef.current?.send({ type: 'broadcast', event: 'sync-calci-keys', payload: shortcodes });
          } catch (err) {
            console.warn('Auto quick-key cloud sync failed:', err);
          }
        })();
        toast({ title: `Quick Key ${shortcodeKey} assigned`, description: `${item.name} → code ${shortcodeKey}. Change it anytime in Settings.` });
      }
      
      const newAddition = calciMode === 'quick' ? shortcodeKey : `*${shortcodeKey}`;
      const newInput = calciInput ? `${calciInput}+${newAddition}` : newAddition;
      setCalciInput(newInput);
      handleCalciSubmit(newInput);
      return;
    }

    const existing = cart.find(cartItem => cartItem.id === item.id);
    let step = existing?.quantity_step || item.quantity_step || 1;
    let baseValue = item.base_value || 1;

    // SCALE INJECTION LOGIC
    if (isScaleConnected && scaleWeight > 0) {
      if (item.unit === 'Kilogram (kg)') {
        step = scaleWeight;
        baseValue = scaleWeight;
      } else if (item.unit === 'Gram (g)') {
        step = scaleWeight * 1000;
        baseValue = scaleWeight * 1000;
      }
    }

    const targetQty = existing ? existing.quantity + step : baseValue;

    if (item.stock_quantity !== null && item.stock_quantity !== undefined) {
      const invUnit = (item as any).inventory_unit;
      const sellUnit = (item as any).selling_unit || item.unit;
      const targetInInvUnit = convertToInventoryUnit(targetQty, sellUnit, invUnit);
      if (targetInInvUnit > Number(item.stock_quantity)) {
        toast({
          title: '🚫 Stock Limit Exceeded',
          description: `Cannot add more ${item.name}. Available stock: ${formatStoredQuantity(item.stock_quantity, invUnit || item.unit)}.`,
          variant: 'destructive',
        });
        return;
      }
    }

    setCart(prev => {
      if (existing) {
        return prev.map(cartItem => cartItem.id === item.id ? {
          ...cartItem,
          quantity: cartItem.quantity + step
        } : cartItem);
      }
      const storePrice = item.price;
      const channelPrice = getChannelPrice(item, orderChannel);

      // Apply active happy hour discount automatically
      const hhResult = getEffectiveItemPrice(channelPrice, happyHourRules);
      const effectivePrice = hhResult.isHappyHour ? hhResult.price : channelPrice;

      return [...prev, {
        ...item,
        store_price: storePrice,
        price: effectivePrice,
        original_price: hhResult.isHappyHour ? channelPrice : undefined,
        is_happy_hour: hhResult.isHappyHour,
        happy_hour_rule: hhResult.isHappyHour ? hhResult.ruleName : undefined,
        quantity: baseValue
      }];
    });
    // Low-stock warning when item drops below configured threshold
    if (isLowStock(item)) {
      const invUnit = (item as any).inventory_unit;
      toast({
        title: '⚠️ Low Stock',
        description: `${item.name}: only ${formatStoredQuantity(item.stock_quantity!, invUnit || item.unit)} left`,
      });
    }
    // Clear search after adding to cart for user friendliness
    setSearchQuery('');
  };
  // Quick Chip handler: parses chip text (e.g., "500 ml") and adds with converted quantity
  const handleAddCustomItem = ({ name, price }: { name: string; price: number }) => {
    const customItem = {
      id: `custom-${Date.now()}`,
      name: name,
      price: price,
      price_zomato: price,
      price_swiggy: price,
      base_value: 1,
      unit: 'Piece (pc)',
      category: 'Custom',
      tax_rate: 0,
      stock_quantity: null,
      unlimited_stock: true,
      minimum_stock_alert: 0,
      branch_id: operatingBranchId || '',
      user_id: profile?.user_id || '',
      ingredients: [],
      is_custom: true
    } as any;
    addToCart(customItem);
  };

  const addToCartWithChip = (item: Item, chipText: string) => {
    const chipQty = parseQuickChipQuantity(chipText, item.unit);
    if (chipQty === null || chipQty <= 0) {
      toast({
        title: 'Invalid Chip',
        description: `Could not parse "${chipText}"`,
        variant: 'destructive',
      });
      return;
    }
    const existing = cart.find(cartItem => cartItem.id === item.id);
    const targetQty = existing ? existing.quantity + chipQty : chipQty;

    if (item.stock_quantity !== null && item.stock_quantity !== undefined) {
      const invUnit = (item as any).inventory_unit;
      const sellUnit = (item as any).selling_unit || item.unit;
      const targetInInvUnit = convertToInventoryUnit(targetQty, sellUnit, invUnit);
      if (targetInInvUnit > Number(item.stock_quantity)) {
        toast({
          title: '🚫 Stock Limit Exceeded',
          description: `Cannot add ${chipText} of ${item.name}. Available stock: ${formatStoredQuantity(item.stock_quantity, invUnit || item.unit)}.`,
          variant: 'destructive',
        });
        return;
      }
    }

    setCart(prev => {
      if (existing) {
        return prev.map(cartItem => cartItem.id === item.id ? {
          ...cartItem,
          quantity: cartItem.quantity + chipQty
        } : cartItem);
      }
      const storePrice = item.price;
      const channelPrice = getChannelPrice(item, orderChannel);
      return [...prev, {
        ...item,
        store_price: storePrice,
        price: channelPrice,
        quantity: chipQty
      }];
    });
    if (isLowStock(item)) {
      const invUnit = (item as any).inventory_unit;
      toast({
        title: '⚠️ Low Stock',
        description: `${item.name}: only ${formatStoredQuantity(item.stock_quantity!, invUnit || item.unit)} left`,
      });
    }
    setSearchQuery('');
  };

  const addToCartWithAmount = (item: Item, amount: number) => {
    const channelPrice = getChannelPrice(item, orderChannel);
    if (channelPrice <= 0) return;
    const baseValue = item.base_value || 1;
    const calculatedQty = parseFloat(((amount * baseValue) / channelPrice).toFixed(3));
    
    const existing = cart.find(cartItem => cartItem.id === item.id);
    const targetQty = existing ? existing.quantity + calculatedQty : calculatedQty;
    
    if (item.stock_quantity !== null && item.stock_quantity !== undefined) {
      const invUnit = (item as any).inventory_unit;
      const sellUnit = (item as any).selling_unit || item.unit;
      const targetInInvUnit = convertToInventoryUnit(targetQty, sellUnit, invUnit);
      if (targetInInvUnit > Number(item.stock_quantity)) {
        toast({
          title: '🚫 Stock Limit Exceeded',
          description: `Cannot add ₹${amount} worth of ${item.name}. Available stock: ${formatStoredQuantity(item.stock_quantity, invUnit || item.unit)}.`,
          variant: 'destructive',
        });
        return;
      }
    }
    
    setCart(prev => {
      if (existing) {
        return prev.map(cartItem => cartItem.id === item.id ? {
          ...cartItem,
          quantity: parseFloat((cartItem.quantity + calculatedQty).toFixed(3))
        } : cartItem);
      }
      return [...prev, {
        ...item,
        store_price: item.price,
        price: channelPrice,
        quantity: calculatedQty
      }];
    });
    
    if (isLowStock(item)) {
      const invUnit = (item as any).inventory_unit;
      toast({
        title: '⚠️ Low Stock',
        description: `${item.name}: only ${formatStoredQuantity(item.stock_quantity!, invUnit || item.unit)} left`,
      });
    }
    setSearchQuery('');
  };

  useBarcodeScanner({
    onScan: (barcode) => {
      const item = items.find((i: any) => i.barcode === barcode);
      if (item) {
        addToCart(item);
        toast({ title: "Scanned", description: `${item.name} added to cart.` });
      } else {
        toast({ title: "Not found", description: `Barcode ${barcode} not recognized.`, variant: 'destructive' });
      }
    }
  });

  const updateQuantity = (id: string, change: number) => {
    const cartItem = cart.find(c => c.id === id);
    if (!cartItem) return;

    const step = cartItem.quantity_step || 1;
    const actualChange = change > 0 ? step : -step;
    const targetQty = cartItem.quantity + actualChange;

    if (actualChange > 0 && cartItem.stock_quantity !== null && cartItem.stock_quantity !== undefined) {
      const invUnit = (cartItem as any).inventory_unit;
      const sellUnit = (cartItem as any).selling_unit || cartItem.unit;
      const targetInInvUnit = convertToInventoryUnit(targetQty, sellUnit, invUnit);
      if (targetInInvUnit > Number(cartItem.stock_quantity)) {
        toast({
          title: '🚫 Stock Limit Exceeded',
          description: `Cannot increase quantity. Available stock: ${formatStoredQuantity(cartItem.stock_quantity, invUnit || cartItem.unit)}.`,
          variant: 'destructive',
        });
        return;
      }
    }

    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const newQuantity = Math.max(0, item.quantity + actualChange);
          return {
            ...item,
            quantity: newQuantity
          };
        }
        return item;
      }).filter(item => item.quantity > 0);
    });
  };
  const handlePortionChange = (id: string, size: PortionSize) => {
    const existing = cart.find(item => item.id === id);
    if (!existing || !canUsePortions(existing) || getPortionSize(existing) === size) return;
    try {
      const updated = changePortion(existing, size);
      setCart(prev => prev.map(item => item.id === id ? updated : item));
    } catch (error) {
      toast({ title: 'Size not changed', description: error instanceof Error ? error.message : 'Not enough stock for this size', variant: 'destructive' });
    }
  };
  const startEditingQuantity = (id: string, currentQuantity: number) => {
    setEditingQuantity(id);
    setTempQuantity(currentQuantity.toString());
  };
  const saveQuantity = (id: string) => {
    const newQuantity = parseFloat(tempQuantity);
    if (newQuantity && newQuantity > 0) {
      const cartItem = cart.find(c => c.id === id);
      const storedQuantity = cartItem && canUsePortions(cartItem) ? newQuantity * portionFactor(getPortionSize(cartItem)) : newQuantity;
      if (cartItem && cartItem.stock_quantity !== null && cartItem.stock_quantity !== undefined) {
        const invUnit = (cartItem as any).inventory_unit;
        const sellUnit = (cartItem as any).selling_unit || cartItem.unit;
        const targetInInvUnit = convertToInventoryUnit(storedQuantity, sellUnit, invUnit);
        if (targetInInvUnit > Number(cartItem.stock_quantity)) {
          toast({
            title: '🚫 Stock Limit Exceeded',
            description: `Only ${formatStoredQuantity(cartItem.stock_quantity, invUnit || cartItem.unit)} available in stock.`,
            variant: 'destructive',
          });
          return;
        }
      }
      setCart(prev => prev.map(item => item.id === id ? {
        ...item,
        quantity: storedQuantity
      } : item).filter(item => item.quantity > 0));
    } else {
      // If quantity is 0 or invalid, remove item from cart
      setCart(prev => prev.filter(item => item.id !== id));
    }
    setEditingQuantity(null);
    setTempQuantity('');
  };
  const cancelEditQuantity = () => {
    setEditingQuantity(null);
    setTempQuantity('');
  };
  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };
  const clearCart = () => {
    setCart([]);
    setCalciInput('');
    setDiscount(0);
    setIsEditMode(false);
    setEditingBill(null);
    setLoyaltyPoints(0);
    setLoyaltyRedeemActive(false);
    // Navigate back to billing without any state
    navigate('/billing', {
      replace: true
    });
  };

  // Dialog state for unassigned Quick Key in Quick Mode
  const [unassignedQuickKeyOpen, setUnassignedQuickKeyOpen] = useState(false);
  const [unassignedCodeInfo, setUnassignedCodeInfo] = useState<{ code: string; price: number; qty: number } | null>(null);
  const handleCalciSubmit = (expression: string): boolean => {
    // A real counter entry is short; refuse anything long before pattern matching
    if (!acceptsCalciExpression(expression)) return false;
    if (!expression.trim()) {
      setCart([]);
      return true;
    }
    
    try {
      // Split by +
      const parts = expression.split('+');
      const localCart: CartItem[] = [];
      
      const shortcodesStr = localStorage.getItem('hotel_pos_calci_shortcodes');
      let shortcodes: Record<string, string> = {};
      try { if (shortcodesStr) { const parsed = JSON.parse(shortcodesStr); shortcodes = (parsed && typeof parsed === 'object') ? parsed : {}; } } catch {}
      
      let itemsAdded = 0;
      let pendingUnassigned: { code: string; price: number; qty: number } | null = null;

      for (const part of parts) {
        let trimmed = part.trim().toLowerCase();
        if (!trimmed) continue;
        let qty = 1;
        let itemIdentifier = trimmed;
        
        // Extract quantity multiplier
        // Support both "Item * Qty" (e.g. "1*3" -> Item 1, Qty 3) and "Qty * Item" formats
        const endsWithQtyMatch = trimmed.match(/^(.+?)\s*[*xA-]\s*(\d+(?:\.\d+)?)$/i);
        if (endsWithQtyMatch) {
          itemIdentifier = endsWithQtyMatch[1].trim();
          qty = parseFloat(endsWithQtyMatch[2]);
        } else {
          // Fallback to "Qty * Item" (e.g. "3 * *1")
          const startsWithQtyMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*[*xA-]\s*(.+)$/i);
          if (startsWithQtyMatch) {
            qty = parseFloat(startsWithQtyMatch[1]);
            itemIdentifier = startsWithQtyMatch[2].trim();
          }
        }
        
        // 1. Check if it's a shortcode (MUST have * or # prefix to avoid overlapping with unrated cash amounts)
        let matchedItemId: string | undefined = undefined;
        
        if (itemIdentifier.startsWith('*') || itemIdentifier.startsWith('#')) {
           const withoutPrefix = itemIdentifier.substring(1);
           if (shortcodes[withoutPrefix]) {
             matchedItemId = shortcodes[withoutPrefix];
           }
        } else if (calciMode === 'quick') {
           if (shortcodes[itemIdentifier]) {
             matchedItemId = shortcodes[itemIdentifier];
           } else {
             // Quick Mode Unassigned Code Handler:
             // Track the first unassigned code for dialog prompt after processing all parts
             const attemptedPrice = parseFloat(itemIdentifier);
             if (!isNaN(attemptedPrice) && attemptedPrice > 0 && !pendingUnassigned) {
               pendingUnassigned = { code: itemIdentifier, price: attemptedPrice, qty: qty };
             }
             continue;
           }
        }

        if (matchedItemId) {
          const actualItem = items.find(i => i.id === matchedItemId);
          if (actualItem && !isNaN(qty) && qty > 0) {
            const safeQty = qty * (actualItem.base_value || 1); // Allow decimal quantities for grams, ml, etc.
            const existingIdx = localCart.findIndex(ci => ci.id === actualItem.id);
            if (existingIdx >= 0) {
              localCart[existingIdx] = { ...localCart[existingIdx], quantity: localCart[existingIdx].quantity + safeQty };
            } else {
              localCart.push({ ...actualItem, quantity: safeQty, store_price: actualItem.price });
            }
            itemsAdded++;
            continue;
          }
        }
        
        // 2. If no shortcode matched, process as a standard price entry
        const price = parseFloat(itemIdentifier);
        
        if (isNaN(price) || isNaN(qty) || price <= 0 || qty <= 0) continue;
        
        setRecentCalciPrices(prev => {
          const filtered = prev.filter(p => p !== price);
          const next = [price, ...filtered].slice(0, 4);
          try { localStorage.setItem('hotel_pos_recent_calci_prices', JSON.stringify(next)); } catch {}
          return next;
        });
        
        const tempId = `calci-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const newItem: CartItem = {
          id: tempId,
          name: `Item`,
          item_name_override: `Item`,
          price: price,
          quantity: qty,
          is_active: true,
          unit: 'pcs',
          base_value: 1,
          is_tax_inclusive: true,
          tax_rate_id: null,
          store_price: price
        };
        
        // Consolidate: if a calci item with the same price already exists, increase qty
        const existingIdx = localCart.findIndex(ci => String(ci.id).startsWith('calci-') && ci.price === price);
        if (existingIdx >= 0) {
          localCart[existingIdx] = { ...localCart[existingIdx], quantity: localCart[existingIdx].quantity + qty };
        } else {
          localCart.push(newItem);
        }
        itemsAdded++;
      }
      
      // MERGE into existing cart — never wipe items added via POS grid or Mobile Menu
      setCart(prev => {
        let updated = [...prev];
        for (const newItem of localCart) {
          const idx = updated.findIndex(ci => ci.id === newItem.id);
          if (idx >= 0) {
            updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + newItem.quantity };
          } else {
            updated.push(newItem);
          }
        }
        return updated;
      });

      // If there was an unassigned code in Quick Mode, show the dialog after setting valid items
      if (pendingUnassigned) {
        setUnassignedCodeInfo(pendingUnassigned);
        setUnassignedQuickKeyOpen(true);
        return false;
      }

      return true;
    } catch (err) {
      toast({ title: "Error parsing expression", variant: "destructive" });
      return false;
    }
  };
  
  const handleCalciKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleCalciSubmit(calciInput);
    }
  };

  const handleVoiceIntent = useCallback((intent: VoiceIntent) => {
    switch (intent.intent) {
      case 'add_item': {
        if (intent.itemId) {
          const item = items.find(i => i.id === intent.itemId);
          if (!item) {
            toast({ title: 'Item not found', description: intent.itemName || intent.raw, variant: 'destructive' });
            return;
          }
          const qty = Math.max(1, Math.round(intent.qty || 1));
          for (let n = 0; n < qty; n++) addToCart(item);
          toast({ title: 'Added by voice', description: `${item.name} × ${qty}` });
        } else if (intent.candidates?.length) {
          setSearchQuery(intent.candidates[0].name);
          toast({ title: 'Multiple matches', description: `Showing "${intent.candidates[0].name}" — tap to confirm.` });
        }
        break;
      }
      case 'clear_cart':
        clearCart();
        toast({ title: 'Cart cleared' });
        break;
      case 'open_pay':
      case 'complete_payment':
        if (cart.length === 0) {
          toast({ title: 'Cart is empty', variant: 'destructive' });
        } else {
          if (quickBillEnabled) {
            executeFastCash();
          } else {
            setPaymentDialogOpen(true);
          }
        }
        break;
      case 'set_payment': {
        const pm = intent.paymentMethod;
        if (pm) {
          const match = paymentTypes.find(pt => pt.payment_type?.toLowerCase() === pm);
          if (match) setSelectedPayment(match.payment_type);
          else setSelectedPayment(pm);
          toast({ title: `Payment: ${pm.toUpperCase()}${intent.amount ? ` ₹${intent.amount}` : ''}` });
        }
        break;
      }
      case 'set_discount':
        if (typeof intent.discount === 'number') {
          setDiscount(intent.discount);
          toast({ title: `Discount set: ₹${intent.discount}` });
        }
        break;
      case 'set_customer':
        if (intent.mobile) {
          try { localStorage.setItem('pending_customer_phone', intent.mobile); } catch {}
          toast({ title: `Customer: ${intent.mobile}` });
        }
        break;
      default:
        break;
    }
  }, [items, cart, paymentTypes]);

  const handleViewModeChange = (mode: 'grid' | 'list') => {
    setViewMode(mode);
    localStorage.setItem('billing-view-mode', mode);
  };
  const getTotalAmount = () => {
    const subtotal = cart.reduce((sum, item) => {
      const baseValue = item.base_value || 1;
      const itemTotal = (item.quantity / baseValue) * item.price;
      return sum + itemTotal;
    }, 0);
    return Math.max(0, subtotal - discount);
  };
  const total = getTotalAmount();

  // Map payment types to valid enum values
  const mapPaymentMode = (paymentType: string): PaymentMode => {
    const normalizedType = paymentType.toLowerCase().trim();
    switch (normalizedType) {
      case 'cash':
        return 'cash';
      case 'upi':
      case 'phonepe':
      case 'gpay':
      case 'paytm':
        return 'upi';
      case 'card':
      case 'debit':
      case 'credit':
        return 'card';
      default:
        return 'other';
    }
  };
  const updateBill = async () => {
    if (!editingBill) return;
    if (cart.length === 0) {
      toast({
        title: "Error",
        description: "Cart is empty",
        variant: "destructive"
      });
      return;
    }
    if (!selectedPayment) {
      toast({
        title: "Error",
        description: "Please select a payment method",
        variant: "destructive"
      });
      return;
    }
    try {
      console.log('Updating bill:', editingBill.id);
      const paymentMode = mapPaymentMode(selectedPayment);

      // Calculate GST if enabled
      let taxSummary: any = null;
      let totalTax = 0;
      let totalExclusiveTax = 0;
      let itemTaxes: any[] = [];
      if (gstSettings.enabled) {
        const { calculateItemTax, calculateBillTaxSummary } = await import('@/utils/gstCalculator');
        itemTaxes = cart.map(item => {
          const itemAny = item as any;
          const taxRateId = itemAny.tax_rate_id;
          const taxRateInfo = taxRateId ? gstSettings.taxRatesMap[taxRateId] : null;
          if (!taxRateInfo) return { taxableAmount: (item.quantity / (item.base_value || 1)) * item.price, cgst: 0, sgst: 0, cess: 0, totalTax: 0, totalWithTax: (item.quantity / (item.base_value || 1)) * item.price, taxRate: 0, _cessRate: 0, _taxName: '', _isTaxInclusive: true };
          const lineTotal = (item.quantity / (item.base_value || 1)) * item.price;
          const isTaxInclusive = itemAny.is_tax_inclusive !== false;
          const cessRate = (taxRateInfo as any).cess_rate || taxRateInfo.cess || 0;
          const result = calculateItemTax(lineTotal, taxRateInfo.rate, cessRate, isTaxInclusive);
          if (!isTaxInclusive) {
            totalExclusiveTax += result.totalTax;
          }
          return { ...result, _cessRate: cessRate, _taxName: taxRateInfo.name || `GST ${taxRateInfo.rate}%`, _isTaxInclusive: isTaxInclusive };
        });
        const summary = calculateBillTaxSummary(cart.map((item, i) => ({
          price: item.price,
          quantity: item.quantity,
          total: (item.quantity / (item.base_value || 1)) * item.price,
          taxRate: itemTaxes[i].taxRate,
          taxName: (itemTaxes[i] as any)._taxName || `GST ${itemTaxes[i].taxRate}%`,
          cessRate: (itemTaxes[i] as any)._cessRate || 0,
          isTaxInclusive: (itemTaxes[i] as any)._isTaxInclusive !== false,
          hsnCode: (item as any).hsn_code || gstSettings.taxRatesMap[(item as any).tax_rate_id]?.hsn_code || ''
        })));
        taxSummary = summary;
        totalTax = itemTaxes.reduce((s, t) => s + t.totalTax, 0);
      }

      // Update bill with GST fields
      const billPayload: any = {
        total_amount: getTotalAmount() + totalExclusiveTax,
        discount: discount,
        payment_mode: paymentMode,
        is_edited: true
      };

      if (gstSettings.enabled && taxSummary) {
        billPayload.tax_summary = JSON.stringify(taxSummary);
        billPayload.total_tax = totalTax;
      }

      // Anti-theft: detect items removed from a bill that already went to the kitchen
      try {
        const { data: oldLines } = await supabase
          .from('bill_items')
          .select('item_id, quantity, price, item_name_override, items(name)')
          .eq('bill_id', editingBill.id);
        const removed = diffRemovedItems(
          (oldLines || []).map((l: any) => ({ item_id: l.item_id, quantity: l.quantity, price: l.price, name: l.item_name_override || l.items?.name })),
          cart.map(c => ({ id: c.id, quantity: c.quantity })),
        );
        if (removed.length > 0 && (editingBill as any).kitchen_status) {
          void reportAntiTheft('item_removed_after_kot', {
            branchId: (editingBill as any).branch_id ?? operatingBranchId,
            billId: editingBill.id,
            billNo: editingBill.bill_no,
            amount: removed.reduce((s, r) => s + r.value, 0),
            details: { items: removed.map(r => `${r.qty}x ${r.name}`).join(', ') },
          });
        }
      } catch (e) { console.warn('anti-theft diff failed', e); }

      // Submit all lines together; the server checks prices and calculates totals.
      const billItems = cart.map(item => {
        const baseValue = item.base_value || 1;
        const lineTotal = (item.quantity / baseValue) * item.price;
        const billItem: any = {
          bill_id: editingBill.id,
          item_id: String(item.id).startsWith('calci-') ? null : item.id,
          quantity: item.quantity,
          price: item.price,
          total: lineTotal,
          base_value: baseValue,
          unit: item.unit,
          billing_type: String(item.id).startsWith('calci-') ? 'calci' : 'pos',
          item_name_override: String(item.id).startsWith('calci-') ? item.name : undefined
        };

        if (gstSettings.enabled) {
          const itemAny = item as any;
          const taxRateId = itemAny.tax_rate_id;
          if (taxRateId && gstSettings.taxRatesMap) {
            const taxRateInfo = gstSettings.taxRatesMap[taxRateId];
            if (taxRateInfo) {
              billItem.tax_rate_snapshot = taxRateInfo.rate;
              billItem.tax_rate = taxRateInfo.rate;
              billItem.hsn_code = itemAny.hsn_code || taxRateInfo.hsn_code || null;
              billItem.tax_type = 'GST';

              const taxRate = taxRateInfo.rate;
              const isTaxInclusive = itemAny.is_tax_inclusive !== false;
              const cessRate = taxRateInfo.cess || 0;
              let taxableValue = lineTotal;
              let taxAmount = 0;
              if (isTaxInclusive) {
                taxableValue = lineTotal / (1 + (taxRate + cessRate) / 100);
                taxAmount = lineTotal - taxableValue;
              } else {
                taxAmount = lineTotal * (taxRate + cessRate) / 100;
              }
              billItem.taxable_amount = Math.round(taxableValue * 100) / 100;
              billItem.tax_amount = Math.round(taxAmount * 100) / 100;
            }
          }
        }
        return billItem;
      });
      const {
        error: itemsError
      } = await supabase.rpc('secure_update_bill', {
        p_bill_id: editingBill.id,
        p_bill: billPayload,
        p_items: billItems,
      });
      if (itemsError) {
        console.error('Bill items error:', itemsError);
        throw itemsError;
      }
      toast({
        title: "Success",
        description: `Bill ${editingBill.bill_no} updated successfully!`
      });

      // Clear cart and navigate back to reports
      clearCart();
      navigate('/reports');
    } catch (error) {
      console.error('Error updating bill:', error);
      toast({
        title: "Error",
        description: "Failed to update bill. Please try again.",
        variant: "destructive"
      });
    }
  };

  // Helper function to save bill to database securely via Server RPC
  const saveBillToDatabase = async (
    billPayload: any,
    validCart: CartItem[],
    billNumber: string
  ) => {
    // 0. Verify offline SaaS license status
    const licStatus = checkOfflineLicenseStatus();
    if (!licStatus.isValid) {
      toast({
        title: '🚫 License Lockout',
        description: licStatus.lockReason === 'clock_tampered'
          ? 'System clock discrepancy detected. Please connect to internet to verify license.'
          : '7-Day Offline Grace Period Expired. Please connect to internet to verify active subscription.',
        variant: 'destructive',
      });
      throw new Error('SaaS Subscription License Expired or Lockout.');
    }

    // 1. Invoke the secure stored procedure to calculate and insert everything server-side
    const { data: resultData, error: rpcError } = await supabase.rpc('secure_create_bill', {
      p_bill_payload: {
        bill_no: billNumber,
        total_amount: billPayload.total_amount,
        created_by: profile?.user_id,
        payment_mode: billPayload.payment_mode,
        payment_details: billPayload.payment_details,
        additional_charges: billPayload.additional_charges,
        discount: billPayload.discount || 0,
        order_type: billPayload.order_type || 'dine_in',
        table_no: billPayload.table_no || null,
        customer_mobile: billPayload.customer_mobile || null,
        customer_gstin: billPayload.customer_gstin || null,
        branch_id: operatingBranchId || null,
        admin_id: adminId || null,
        channel: billPayload.channel || 'store',
        billing_type: appBillingMode,
        date: format(new Date(), 'yyyy-MM-dd')
      },
      p_cart_items: validCart.map(item => {
        const baseValue = item.base_value || 1;
        const lineTotal = (item.quantity / baseValue) * item.price;
        return {
          id: String(item.id).startsWith('calci-') ? null : item.id,
          name: item.name,
          item_name_override: item.item_name_override || item.name,
          price: item.price,
          quantity: item.quantity,
          base_value: baseValue,
          unit: item.unit || (item as any).selling_unit || 'pcs',
          selling_unit: (item as any).selling_unit || item.unit || 'pcs',
          total: lineTotal,
          billing_type: String(item.id).startsWith('calci-') ? 'calci' : 'pos'
        };
      })
    });

    if (rpcError) {
      console.error('Error invoking secure_create_bill RPC:', rpcError);
      throw rpcError;
    }
    if (!resultData) throw new Error('Failed to create secure bill record');

    const billData = resultData as any;

    toast({
      title: "Success",
      description: `Bill ${billNumber} generated!`,
      duration: 2000
    });
    playCompletionChime();

    // Invalidate report & bill caches immediately
    invalidateRelatedData('bills');

    // === INSTANT 4-LAYER SYNC ===
    // Layer 3: Window custom events - same tab (0ms)
    window.dispatchEvent(new CustomEvent('bills-updated'));
    if (selectedTableNumber) {
      window.dispatchEvent(new CustomEvent('table-status-changed', { detail: { tableNumber: selectedTableNumber, status: 'available' } }));
    }
    const bc = new BroadcastChannel('zenpos-events');
    bc.postMessage({ type: 'bills-updated' });
    setTimeout(() => bc.close(), 100);

    // Layer 1: BroadcastChannel - same browser tabs (0ms) - INSTANT VOICE
    billsChannel?.postMessage({
      type: 'new-bill',
      bill_no: billNumber,
      bill_id: billData.id,
      timestamp: Date.now()
    });

    // Layer 2: Supabase Broadcast - cross-device (<100ms) - INSTANT VOICE
    syncChannelRef.current?.send({
      type: 'broadcast',
      event: 'new-bill',
      payload: {
        bill_id: billData.id,
        bill_no: billNumber,
        action: 'create',
        timestamp: Date.now()
      }
    });

    return billData;
  };

  const printSplitKOTsWithFeedback = async (
    validCart: CartItem[],
    billNumber: string,
    orderType: 'dine_in' | 'parcel' | undefined,
    settingsToUse: typeof billSettings,
    retryStations?: string[],
    isRetry = true
  ) => {
    const catStationMap: Record<string, string> = {};
    for (const c of itemCategories) {
      catStationMap[(c.name || '').toLowerCase()] = (c.print_station || 'kitchen').toLowerCase();
    }
    const kotItems = validCart.map((it: any) => ({
      name: it.name,
      quantity: it.quantity,
      unit: it.unit,
      selling_unit: it.selling_unit,
      category: it.category,
    }));
    const toastId = `kot-${billNumber}-${retryStations?.join('-') || 'all'}`;
    sonnerToast.loading('Printing station KOT/BOT…', {
      id: toastId,
      description: isRetry && retryStations?.length ? `Retrying ${retryStations.join(', ')}` : 'Preparing Kitchen/Bar/Dessert tickets',
    });

    const result = await printKOTs(kotItems, catStationMap, {
      billNo: billNumber,
      tableNo: selectedTableNumber || undefined,
      orderType,
      printerWidth: (settingsToUse?.printerWidth || '58mm') as '58mm' | '80mm',
      shopName: settingsToUse?.shopName,
    }, {
      stationFilter: retryStations,
      onProgress: (event) => {
        const station = event.station.charAt(0).toUpperCase() + event.station.slice(1);
        if (event.status === 'printing') {
          sonnerToast.loading('Printing station KOT/BOT…', {
            id: toastId,
            description: `${event.index}/${event.total}: ${station}${event.deviceName ? ` → ${event.deviceName}` : ' → active printer'}`,
          });
        }
      }
    });

    const failedStations = result.results.filter((r: KOTPrintStationResult) => !r.ok).map(r => r.station);
    if (result.failed > 0) {
      retryKOTRef.current = () => printSplitKOTsWithFeedback(validCart, billNumber, orderType, settingsToUse, failedStations);
      sonnerToast.error(`KOT failed for ${result.failed} station${result.failed > 1 ? 's' : ''}`, {
        id: toastId,
        description: failedStations.join(', '),
        action: {
          label: 'Retry failed',
          onClick: () => retryKOTRef.current?.(),
        },
        duration: 10000,
      });
    } else if (result.ok > 0) {
      sonnerToast.success('Station KOT/BOT printed', {
        id: toastId,
        description: `${result.ok} station${result.ok > 1 ? 's' : ''} printed successfully`,
      });
    } else {
      sonnerToast.dismiss(toastId);
    }
    return result;
  };

  /** Which tickets go to the kitchen USB printer and which to mapped station printers. */
  const planKitchenDispatch = (validCart: CartItem[]) => {
    const catStationMap: Record<string, string> = {};
    for (const c of itemCategories) {
      catStationMap[(c.name || '').toLowerCase()] = (c.print_station || 'kitchen').toLowerCase();
    }
    const kotItems: KOTItem[] = validCart.map((it: any) => ({
      name: it.name, quantity: it.quantity, unit: it.unit, selling_unit: it.selling_unit, category: it.category,
    }));
    const groups = groupItemsByStation(kotItems, catStationMap);
    const route = routeKitchenTickets(Object.keys(groups), getStationMap(), kitchenPrinter.isActive());
    return { groups, ...route };
  };

  /** Kitchen ticket on its own USB printer — runs alongside the customer receipt. */
  const sendKitchenPrinterTicket = async (
    plan: ReturnType<typeof planKitchenDispatch>,
    billNumber: string,
    orderType: 'dine_in' | 'parcel' | undefined,
    tableNo: string | undefined,
    shopName: string | undefined,
  ): Promise<void> => {
    const items = plan.kitchenStations.flatMap(st => plan.groups[st] || []);
    if (items.length === 0) return;
    const bytes = buildKOTBytes('kitchen', items, {
      billNo: billNumber, tableNo, orderType, shopName,
      printerWidth: kitchenPrinter.getConfig()?.width || '58mm',
    });
    const ok = await kitchenPrinter.print(bytes);
    if (!ok) {
      sonnerToast.error('Kitchen ticket not printed', {
        id: `kitchen-${billNumber}`,
        description: `Bill ${billNumber} is saved. Check the kitchen printer cable and power.`,
        action: { label: 'Retry', onClick: () => void sendKitchenPrinterTicket(plan, billNumber, orderType, tableNo, shopName) },
        duration: 10000,
      });
    }
  };

  // Handler for retry print button in error dialog
  const handleRetryPrint = async () => {
    if (!pendingPaymentRef.current) return;

    setIsRetryingPrint(true);
    try {
      const printed = await printReceipt(pendingPaymentRef.current.printData);
      if (printed) {
        // Print successful - now save the bill
        setPrinterErrorOpen(false);
        await saveBillToDatabase(
          pendingPaymentRef.current.billPayload,
          pendingPaymentRef.current.validCart,
          pendingPaymentRef.current.printData.billNo
        );
        pendingPaymentRef.current = null;
      } else {
        // Still failed
        setPrinterErrorMessage("Printer did not respond. Check connection.");
      }
    } catch (e: any) {
      console.error("Retry print failed:", e);
      setPrinterErrorMessage(e.message || "Print failed. Try again.");
    } finally {
      setIsRetryingPrint(false);
    }
  };

  // Handler for save without printing button in error dialog
  const handleSaveWithoutPrint = async () => {
    if (!pendingPaymentRef.current) return;

    setPrinterErrorOpen(false);
    try {
      await saveBillToDatabase(
        pendingPaymentRef.current.billPayload,
        pendingPaymentRef.current.validCart,
        pendingPaymentRef.current.printData.billNo
      );

      // Fallback to browser print
      await printBrowserReceipt(pendingPaymentRef.current.printData);

      toast({
        title: "Bill Saved",
        description: "Bill saved without Bluetooth printing. Browser print opened.",
      });
    } catch (error: any) {
      console.error('Error saving bill:', error);
      toast({
        title: "Save Error",
        description: error.message || "Failed to save bill",
        variant: "destructive"
      });
    } finally {
      pendingPaymentRef.current = null;
    }
  };

  // WhatsApp Share and CRM Save
  const handleWhatsAppShare = async (
    billNo: string,
    customerMobile: string,
    cartItems: CartItem[],
    total: number,
    paymentMethod: string,
    adminId: string | null | undefined,
    paymentDetails?: Record<string, number>,
    gstData?: { taxSummary?: string; totalTax?: number; isComposition?: boolean; roundOff?: number; gstin?: string; logoUrl?: string; customerName?: string },
    orderType?: 'dine_in' | 'parcel'
  ) => {
    try {
      const { formatBillMessage, shareViaWhatsApp, isValidPhoneNumber } = await import('@/utils/whatsappBillShare');

      // Image mode: skip phone validation (uses share dialog)
      // Text mode: requires valid phone
      const isImageMode = whatsappShareMode === 'image';
      if (!isImageMode && !isValidPhoneNumber(customerMobile)) {
        toast({ title: "Invalid Phone", description: "Cannot send WhatsApp - invalid number", variant: "destructive" });
        return;
      }


      const now = new Date();
      const subtotal = cartItems.reduce((sum, item) => {
        const baseValue = item.base_value || 1;
        return sum + (item.quantity / baseValue) * item.price;
      }, 0);

      // Check share mode from settings
      if (whatsappShareMode === 'image') {
        // Image mode: generate colorful bill image
        const { shareBillImageViaWhatsApp } = await import('@/utils/billImageGenerator');
        const billData = {
          billNo,
          shopName: billSettings?.shopName || profile?.hotel_name || 'Hotel',
          address: billSettings?.address,
          phone: billSettings?.contactNumber,
          items: cartItems.map(item => ({
            name: item.name,
            quantity: item.quantity,
            total: (item.quantity / (item.base_value || 1)) * item.price,
            unit: item.unit,
            price: item.price,
            base_value: item.base_value
          })),
          subtotal,
          total,
          date: now.toLocaleDateString('en-IN'),
          time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          paymentMethod,
          totalItemsCount: cartItems.length,
          smartQtyCount: calculateSmartQtyCount(cartItems),
          paymentDetails,
          // GST fields
          gstin: gstData?.gstin,
          taxSummary: gstData?.taxSummary,
          totalTax: gstData?.totalTax,
          isComposition: gstData?.isComposition,
          roundOff: gstData?.roundOff,
          orderType: orderType,
          // Shop logo
          logoUrl: gstData?.logoUrl,
          fontFamily: billSettings?.billFontFamily || getStoredBillFont(operatingBranchId),
          fontScale: billSettings?.billFontScale ? Number(billSettings.billFontScale) : getStoredBillFontScale(operatingBranchId),
          footerMessage: billSettings?.billBottomText || getStoredFooterMessage(operatingBranchId)
        };
        const result = await shareBillImageViaWhatsApp(customerMobile, billData);
        if (result.success) {
          toast({
            title: result.method === 'share' ? 'Bill Image Shared!' : 'Bill Image Downloaded',
            description: result.method === 'share'
              ? 'Bill image shared via WhatsApp'
              : 'Bill image downloaded. Attach it in WhatsApp chat.',
          });
        } else {
          toast({ title: "Share Failed", description: result.error, variant: "destructive" });
        }
      } else {
        // Text mode: format and send text message
        const message = formatBillMessage({
          billNo,
          shopName: billSettings?.shopName || profile?.hotel_name || 'Hotel',
          items: cartItems.map(item => ({
            name: item.name,
            quantity: item.quantity,
            total: (item.quantity / (item.base_value || 1)) * item.price,
            unit: item.unit,
            price: item.price,
            base_value: item.base_value
          })),
          subtotal,
          total,
          date: now.toLocaleDateString('en-IN'),
          time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
          paymentMethod,
          // GST fields
          gstin: gstData?.gstin,
          taxSummary: gstData?.taxSummary,
          totalTax: gstData?.totalTax,
          isComposition: gstData?.isComposition,
          roundOff: gstData?.roundOff,
          orderType: orderType,
          customerName: gstData?.customerName
        });

        shareViaWhatsApp(customerMobile, message);
        toast({ title: "WhatsApp", description: "Opening WhatsApp to share bill..." });
      }
    } catch (error) {
      toast({ title: "WhatsApp Error", description: "Failed to share via WhatsApp", variant: "destructive" });
    }
  };

  const handleFastCash = () => {
    const currentCart = cart.filter(i => i.quantity > 0);
    
    if (currentCart.length === 0 && !calciInput.trim()) {
      toast({ title: "Cart empty", description: "Add items first", variant: "destructive" });
      return;
    }
    
    if (calciInput.trim()) {
      // Submit calci input first, then flag that we want fast cash after the cart updates
      const success = handleCalciSubmit(calciInput);
      if (success) {
        fastCashPendingRef.current = true;
        // The useEffect will trigger executeFastCash once cart re-renders
      } else {
        // Parse failed — don't leave a dangling ref
        fastCashPendingRef.current = false;
      }
    } else {
      // Cart already has items, proceed immediately
      executeFastCash();
    }
  };
  
  const executeFastCash = () => {
    const cashType = paymentTypes.find(p => p.payment_type.toLowerCase().includes('cash'))?.payment_type || 'Cash';
    const currentTotal = getTotalAmount();
    handleCompletePayment({
      paymentMethod: cashType,
      paymentAmounts: { [cashType]: currentTotal },
      discount,
      discountType: 'flat',
      additionalCharges: additionalCharges.filter(c => c.is_default).map(c => ({
        name: c.name,
        amount: c.amount,
        enabled: c.is_default
      })),
      orderType: defaultOrderType || 'dine_in',
      printAction: 'print',
      localFirst: true
    });
  };

  const handleCompletePayment = async (paymentData: {
    paymentMethod: string;
    paymentAmounts: Record<string, number>;
    discount: number;
    discountType: 'flat' | 'percentage';
    additionalCharges: {
      name: string;
      amount: number;
      enabled: boolean;
    }[];
    finalItems?: CartItem[];
    customerMobile?: string;
    customerName?: string;
    sendWhatsApp?: boolean;
    customerGstin?: string;
    orderType?: 'dine_in' | 'parcel';
    printAction?: 'print' | 'no-print';
    localFirst?: boolean;
  }) => {
    if (paymentInFlightRef.current) return;
    paymentInFlightRef.current = true;
    setCounterBusy(true);
    setPaymentDialogOpen(false);

    const finalCart = paymentData.finalItems || cart;
    const previousCart = [...finalCart];

    try {


      const validCart = previousCart.filter(item => item.quantity > 0);
      if (validCart.length === 0) {
        toast({
          title: "Error",
          description: "Cart was empty",
          variant: "destructive"
        });
        return;
      }

      const isOffline = !navigator.onLine;

      // Get admin_id for data isolation (admin's own id if admin, or parent admin_id if sub-user)
      const adminId = adminProfileId;

      // ======= ZERO-LATENCY BILL NUMBER GENERATION =======
      // Uses shared utility for unified bill numbering across POS and table orders

      // Counter initialization warms the number; never wait on a server fetch at checkout.
      const billNumber = getInstantBillNumber(adminId, operatingBranchId);

      const now = new Date();
      const subtotal = validCart.reduce((sum, item) => {
        const baseValue = item.base_value || 1;
        return sum + (item.quantity / baseValue) * item.price;
      }, 0);

      // Calculate GST if enabled
      let taxSummary: any = null;
      let totalTax = 0;
      let totalExclusiveTax = 0;
      let itemTaxes: any[] = [];
      if (gstSettings.enabled) {
        const { calculateItemTax, calculateBillTaxSummary } = await import('@/utils/gstCalculator');
        itemTaxes = validCart.map(item => {
          const itemAny = item as any;
          const taxRateId = itemAny.tax_rate_id;
          const taxRateInfo = taxRateId ? gstSettings.taxRatesMap[taxRateId] : null;
          if (!taxRateInfo) return { taxableAmount: (item.quantity / (item.base_value || 1)) * item.price, cgst: 0, sgst: 0, cess: 0, totalTax: 0, totalWithTax: (item.quantity / (item.base_value || 1)) * item.price, taxRate: 0, _cessRate: 0, _taxName: '', _isTaxInclusive: true };
          const lineTotal = (item.quantity / (item.base_value || 1)) * item.price;
          const isTaxInclusive = itemAny.is_tax_inclusive !== false;
          const cessRate = (taxRateInfo as any).cess_rate || taxRateInfo.cess || 0;
          const result = calculateItemTax(lineTotal, taxRateInfo.rate, cessRate, isTaxInclusive);
          if (!isTaxInclusive) {
            totalExclusiveTax += result.totalTax;
          }
          return { ...result, _cessRate: cessRate, _taxName: taxRateInfo.name || `GST ${taxRateInfo.rate}%`, _isTaxInclusive: isTaxInclusive };
        });
        const summary = calculateBillTaxSummary(validCart.map((item, i) => ({
          price: item.price,
          quantity: item.quantity,
          total: (item.quantity / (item.base_value || 1)) * item.price,
          taxRate: itemTaxes[i].taxRate,
          taxName: (itemTaxes[i] as any)._taxName || `GST ${itemTaxes[i].taxRate}%`,
          cessRate: (itemTaxes[i] as any)._cessRate || 0,
          isTaxInclusive: (itemTaxes[i] as any)._isTaxInclusive !== false,
          hsnCode: (item as any).hsn_code || gstSettings.taxRatesMap[(item as any).tax_rate_id]?.hsn_code || ''
        })));
        taxSummary = summary;
        totalTax = itemTaxes.reduce((s, t) => s + t.totalTax, 0);
      }

      const totalAdditionalCharges = paymentData.additionalCharges.reduce((sum, charge) => sum + charge.amount, 0);
      let totalAmount = subtotal + totalExclusiveTax + totalAdditionalCharges - paymentData.discount;

      const mapPaymentMode = (method: string): PaymentMode => {
        const lower = method.toLowerCase();
        if (lower.includes('cash')) return 'cash';
        if (lower.includes('upi')) return 'upi';
        if (lower === 'card' || lower.includes('card')) return 'card';
        return 'other';
      };
      const paymentMode = mapPaymentMode(paymentData.paymentMethod);
      const additionalChargesArray = paymentData.additionalCharges.map(c => ({ name: c.name, amount: c.amount }));

      // Round-off: if GST makes total a decimal, round to nearest rupee
      let roundOff = 0;
      if (gstSettings.enabled && totalTax > 0) {
        const rawTotal = totalAmount;
        const roundedTotal = Math.round(rawTotal);
        roundOff = roundedTotal - rawTotal;
        // Only apply if there's actually a decimal difference
        if (Math.abs(roundOff) > 0.001) {
          totalAmount = roundedTotal;
        } else {
          roundOff = 0;
        }
      }

      const billPayload: any = {
        bill_no: billNumber,
        total_amount: totalAmount,
        discount: paymentData.discount,
        payment_mode: paymentMode,
        payment_details: paymentData.paymentAmounts,
        additional_charges: additionalChargesArray,
        created_by: profile?.user_id,
        admin_id: adminId || null,
        branch_id: operatingBranchId || null,
        date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
        // Service Area & Kitchen Display status - enables realtime updates
        service_status: 'pending',
        kitchen_status: 'pending',
        status_updated_at: now.toISOString(),
        table_no: selectedTableNumber || null,
        round_off: roundOff !== 0 ? roundOff : 0,
        order_type: paymentData.orderType || 'dine_in',
        channel: orderChannel,
        customer_mobile: paymentData.customerMobile || null,
        customer_phone: paymentData.customerMobile || null
      };

      // Add GST fields to bill if enabled
      if (gstSettings.enabled && taxSummary) {
        billPayload.tax_summary = JSON.stringify(taxSummary);
        billPayload.total_tax = totalTax;
        billPayload.customer_gstin = paymentData.customerGstin || null;
        // Pass tax rates map for bill_items snapshot (will be removed before insert)
        billPayload._taxRatesMap = gstSettings.taxRatesMap;
        billPayload._isComposition = gstSettings.isComposition;
      }

      // --- DATA PRIVACY: Check if this client should store locally only ---
      const privacyBranchKey = operatingBranchId ? `privacy_storage_mode_${operatingBranchId}` : 'privacy_storage_mode';
      const privacyMode = localStorage.getItem(privacyBranchKey) || localStorage.getItem('privacy_storage_mode') || 'cloud';
      const superAdminBlockedCloud = (profile?.client_permissions as any)?.allow_cloud_storage === false;
      const isLocalOnlyMode = superAdminBlockedCloud || privacyMode === 'local';
      
      // OFFLINE MODE or LOCAL-ONLY MODE - Use PendingBill system (IndexedDB only)
      if (isOffline || isLocalOnlyMode || paymentData.localFirst) {
        const license = checkOfflineLicenseStatus();
        if (!license.isValid) throw new Error('Connect to verify your subscription before billing.');
        if (!adminId || !profile?.user_id || profile.role === 'super_admin') throw new Error('Sign in to your restaurant account before billing.');
        const { offlineManager } = await import('@/utils/offlineManager');

        const pendingBillId = `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

        const pendingBillItems = validCart.map((item, index) => {
          const baseValue = item.base_value || 1;
          const lineTotal = (item.quantity / baseValue) * item.price;
          const billItem: any = {
            item_id: String(item.id).startsWith('calci-') ? null : item.id,
            name: item.name,
            base_value: baseValue,
            unit: item.unit || 'pcs',
            quantity: item.quantity,
            price: item.price,
            total: lineTotal,
            billing_type: String(item.id).startsWith('calci-') ? 'calci' : 'pos',
            item_name_override: String(item.id).startsWith('calci-') ? item.name : undefined
          };

          if (gstSettings.enabled && taxSummary && itemTaxes && itemTaxes[index]) {
            const itemTax = itemTaxes[index];
            const itemAny = item as any;
            const taxRateId = itemAny.tax_rate_id;
            const taxRateInfo = taxRateId ? gstSettings.taxRatesMap[taxRateId] : null;
            if (taxRateInfo) {
              billItem.tax_rate_snapshot = taxRateInfo.rate;
              billItem.hsn_code = itemAny.hsn_code || taxRateInfo.hsn_code || null;
              billItem.tax_amount = Math.round(itemTax.totalTax * 100) / 100;
            }
          }
          return billItem;
        });

        const pendingBillPayload = {
          id: pendingBillId,
          bill_no: billNumber,
          total_amount: totalAmount,
          discount: paymentData.discount,
          payment_mode: paymentMode,
          payment_details: paymentData.paymentAmounts,
          additional_charges: additionalChargesArray,
          created_by: profile?.user_id || '',
          admin_id: adminId || null,
          branch_id: operatingBranchId || null,
          date: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`,
          created_at: now.toISOString(),
          table_no: selectedTableNumber || null,
          round_off: roundOff,
          order_type: paymentData.orderType || 'dine_in',
          tax_summary: taxSummary ? JSON.stringify(taxSummary) : null,
          total_tax: totalTax,
          customer_gstin: paymentData.customerGstin || null,
          customer_mobile: paymentData.customerMobile || null,
          customer_phone: paymentData.customerMobile || null,
          channel: orderChannel,
          billing_type: appBillingMode,
          service_status: 'pending',
          kitchen_status: 'pending',
          items: pendingBillItems
        };

        // Save to pending bills queue (new system)
        await offlineManager.savePendingBill(pendingBillPayload);

        // Cache for local display (so it immediately shows in offline reports/history)
        await offlineManager.cacheBill({
          ...pendingBillPayload,
          is_deleted: false,
          created_at: now.toISOString(),
          bill_items: pendingBillItems.map(item => ({
            item_id: item.item_id,
            quantity: item.quantity,
            price: item.price,
            total: item.total,
            items: {
              name: item.name,
              category: 'Unknown',
              is_active: true
            }
          }))
        }).catch(error => console.warn('Bill is durable; report cache refresh deferred:', error));

        // Trigger local custom event to update reports dashboard
        window.dispatchEvent(new CustomEvent('bills-updated'));
        if (selectedTableNumber) {
          window.dispatchEvent(new CustomEvent('table-status-changed', { detail: { tableNumber: selectedTableNumber, status: 'available' } }));
        }
        const bc = new BroadcastChannel('zenpos-events');
        bc.postMessage({ type: 'bills-updated' });
        setTimeout(() => bc.close(), 100);

        toast({
          title: isLocalOnlyMode && !isOffline ? "Bill Saved Locally" : isOffline ? "Bill Saved Offline" : "Bill Saved",
          description: isLocalOnlyMode && !isOffline 
            ? `${billNumber} saved to this device only (Local Only mode).`
            : `${billNumber} queued. Will sync when online.`,
          duration: 3000
        });
        playCompletionChime();
        clearCart();

        // Try print in offline mode ONLY if auto-print is enabled
        const offlineAutoPrintEnabled = paymentData.printAction ? paymentData.printAction === 'print' : (localStorage.getItem(operatingBranchId ? `hotel_pos_auto_print_${operatingBranchId}` : 'hotel_pos_auto_print') ?? localStorage.getItem('hotel_pos_auto_print')) !== 'false';
        if (offlineAutoPrintEnabled) {
          try {
            const offlinePrintData = {
              billNo: billNumber,
              date: format(now, 'MMM dd, yyyy'),
              time: format(now, 'hh:mm a'),
              items: validCart.map(item => ({
                name: item.name,
                quantity: item.quantity,
                price: item.price,
                total: (item.quantity / (item.base_value || 1)) * item.price,
                unit: item.unit,
                base_value: item.base_value
              })),
              subtotal,
              discount: paymentData.discount,
              additionalCharges: additionalChargesArray,
              total: totalAmount,
              paymentMethod: paymentMode.toUpperCase(),
              paymentDetails: paymentData.paymentAmounts,
              hotelName: profile?.hotel_name || '',
              shopName: billSettings?.shopName,
              address: billSettings?.address,
              contactNumber: billSettings?.contactNumber,
              logoUrl: billSettings?.logoUrl,
              facebook: billSettings?.showFacebook !== false ? billSettings?.facebook : undefined,
              instagram: billSettings?.showInstagram !== false ? billSettings?.instagram : undefined,
              whatsapp: billSettings?.showWhatsapp !== false ? billSettings?.whatsapp : undefined,
              tableNo: selectedTableNumber || undefined,
              totalItemsCount: validCart.length,
              smartQtyCount: calculateSmartQtyCount(validCart),
              // GST fields
              gstin: gstSettings.enabled ? gstSettings.gstin : undefined,
              customerGstin: paymentData.customerGstin || undefined,
              customerMobile: paymentData.customerMobile || undefined,
              taxSummary: billPayload.tax_summary || undefined,
              totalTax: billPayload.total_tax || undefined,
              isComposition: gstSettings.enabled ? gstSettings.isComposition : undefined,
              roundOff: roundOff !== 0 ? roundOff : undefined,
              orderType: paymentData.orderType,
              fontFamily: billSettings?.billFontFamily || getStoredBillFont(operatingBranchId),
              fontScale: billSettings?.billFontScale ? Number(billSettings.billFontScale) : getStoredBillFontScale(operatingBranchId),
              footerMessage: billSettings?.billBottomText || getStoredFooterMessage(operatingBranchId)
            };
            const kitchenPlan = planKitchenDispatch(validCart);
            void sendKitchenPrinterTicket(kitchenPlan, billNumber, paymentData.orderType, selectedTableNumber || undefined, billSettings?.shopName);
            void printReceipt(offlinePrintData as PrintData).then(ok => {
              if (!ok) sonnerToast.warning('Bill saved; receipt awaiting printer', { description: 'Reconnect the printer before retrying the receipt.' });
              else if (kitchenPlan.splitStations.length > 0) void printSplitKOTsWithFeedback(validCart, billNumber, paymentData.orderType, billSettings, kitchenPlan.splitStations, false);
            }).catch(() => sonnerToast.error('Bill saved, but receipt was not printed'));
          } catch (printError) {
            console.log('Print skipped while offline:', printError);
          }
        }
        return;
      }

      // ONLINE MODE - Use cached settings (already loaded at page mount)
      // No blocking fetch needed - billSettings are preloaded from cache + background sync
      const settingsToUse = billSettings;

      const printData: PrintData = {
        billNo: billNumber,
        date: format(now, 'MMM dd, yyyy'),
        time: format(now, 'hh:mm a'),
        items: validCart.map(item => {
          const baseValue = item.base_value || 1;
          return {
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            total: (item.quantity / baseValue) * item.price,
            unit: item.unit,
            base_value: item.base_value,
            selling_unit: (item as any).selling_unit,
            selling_quantity: (item as any).selling_quantity
          };
        }),
        subtotal: subtotal,
        additionalCharges: additionalChargesArray,
        discount: paymentData.discount,
        total: totalAmount,
        paymentMethod: paymentData.paymentMethod.toUpperCase(),
        paymentDetails: paymentData.paymentAmounts,
        hotelName: profile?.hotel_name || '',
        shopName: settingsToUse?.shopName,
        address: settingsToUse?.address,
        contactNumber: settingsToUse?.contactNumber,
        facebook: settingsToUse?.showFacebook !== false ? settingsToUse?.facebook : undefined,
        instagram: settingsToUse?.showInstagram !== false ? settingsToUse?.instagram : undefined,
        whatsapp: settingsToUse?.showWhatsapp !== false ? settingsToUse?.whatsapp : undefined,
        printerWidth: settingsToUse?.printerWidth || '58mm',
        logoUrl: settingsToUse?.logoUrl,
        tableNo: selectedTableNumber || undefined,
        totalItemsCount: validCart.length,
        smartQtyCount: calculateSmartQtyCount(validCart),
        receiptQrEnabled: settingsToUse?.receiptQrEnabled,
        receiptQrType: settingsToUse?.receiptQrType,
        upiId: settingsToUse?.upiId,
        upiName: settingsToUse?.upiName,
        telegram: settingsToUse?.telegram,
        // GST fields
        gstin: gstSettings.enabled ? gstSettings.gstin : undefined,
        customerGstin: paymentData.customerGstin || undefined,
        customerMobile: paymentData.customerMobile || undefined,
        taxSummary: billPayload.tax_summary || undefined,
        totalTax: billPayload.total_tax || undefined,
        isComposition: gstSettings.enabled ? gstSettings.isComposition : undefined,
        footerMessage: settingsToUse?.billBottomText || getStoredFooterMessage(operatingBranchId),
        fontFamily: settingsToUse?.billFontFamily || getStoredBillFont(operatingBranchId),
        fontScale: settingsToUse?.billFontScale ? Number(settingsToUse.billFontScale) : getStoredBillFontScale(operatingBranchId),
        branchId: operatingBranchId || undefined,
        roundOff: roundOff !== 0 ? roundOff : undefined,
        orderType: paymentData.orderType
      };

      // Check auto-print setting
      const autoPrintSetting = (localStorage.getItem(operatingBranchId ? `hotel_pos_auto_print_${operatingBranchId}` : 'hotel_pos_auto_print') ?? localStorage.getItem('hotel_pos_auto_print')) !== 'false';
      const shouldPrint = paymentData.printAction ? paymentData.printAction === 'print' : autoPrintSetting;

      // =========== ZERO LATENCY: FIRE-AND-FORGET ===========
      // Show success immediately, run all operations in background
      // User can start next bill INSTANTLY while print+save happens behind the scenes

      toast({
        title: "Processing Payment...",
        description: `Saving ${billNumber}...`,
        duration: 1000
      });

      // Await database save FIRST
      try {
        const savedBill: any = await saveBillToDatabase(billPayload, validCart, billNumber);

        // UI success cleanup
        clearCart();
        toast({
          title: "✓ Bill Saved",
          description: `Bill ${billNumber} created successfully.`,
          duration: 2000
        });

        // Background tasks (non-blocking after save)
        const postSaveTasks = async () => {
          // 1. Always prioritize the customer bill on the active printer.
          // Station KOTs are only needed when the owner explicitly mapped stations.
          if (shouldPrint) {
            const kitchenPlan = planKitchenDispatch(validCart);
            const kitchenJob = sendKitchenPrinterTicket(kitchenPlan, billNumber, paymentData.orderType, selectedTableNumber || undefined, settingsToUse?.shopName);
            const receiptPrinted = await printReceipt(printData).catch(err => {
              console.error('Receipt print failed:', err);
              return false;
            });

            if (!receiptPrinted) {
              sonnerToast.error('Bill print failed', {
                description: 'Reconnect the printer and use Test Print before the next bill.',
              });
            } else if (kitchenPlan.splitStations.length > 0) {
              await printSplitKOTsWithFeedback(validCart, billNumber, paymentData.orderType, settingsToUse, kitchenPlan.splitStations, false)
                .catch(err => console.error('KOT print failed:', err));
            }
            await kitchenJob.catch(err => console.error('Kitchen ticket failed:', err));
          }


          // 2. Auto-free table if one was selected
          if (selectedTableNumber && adminId) {
            try {
              await (supabase as any)
                .from('tables')
                .update({ status: 'available', is_occupied: false, current_bill_id: null })
                .eq('admin_id', adminId)
                .eq('table_number', selectedTableNumber);

              syncChannelRef.current?.send({
                type: 'broadcast',
                event: 'table-status-updated',
                payload: { table_number: selectedTableNumber, status: 'available', timestamp: Date.now() }
              });
            } catch (tableErr) {
              console.warn('[Billing] Failed to free table:', tableErr);
            }
          }

          // 3. WhatsApp share
          if (paymentData.sendWhatsApp) {
            handleWhatsAppShare(billNumber, paymentData.customerMobile || '', validCart, totalAmount, paymentData.paymentMethod, adminId, paymentData.paymentAmounts, {
              taxSummary: billPayload.tax_summary,
              totalTax: billPayload.total_tax,
              isComposition: gstSettings.isComposition,
              roundOff: roundOff !== 0 ? roundOff : undefined,
              gstin: gstSettings.gstin,
              logoUrl: settingsToUse?.logoUrl,
              customerName: paymentData.customerName
            }, paymentData.orderType).catch(err => console.error('WhatsApp share failed:', err));
          }

          // 4. Save Customer details to CRM (Auto-Save on every Checkout)
          const cleanPhone = paymentData.customerMobile?.replace(/[\s\-\(\)\+]/g, '') || '';
          if (adminId && cleanPhone.length >= 10) {
            try {
              let lookup: any = supabase
                .from('customers')
                .select('id, visit_count, total_spent')
                .eq('admin_id', adminId)
                .eq('phone', cleanPhone);
              if (operatingBranchId) lookup = lookup.eq('branch_id', operatingBranchId);
              const { data: existingCustomer } = await lookup.maybeSingle();

              let targetCustomerId = existingCustomer?.id;

              if (existingCustomer) {
                const updatePayload: any = {
                  visit_count: existingCustomer.visit_count + 1,
                  total_spent: Number(existingCustomer.total_spent) + totalAmount,
                  last_visit: new Date().toISOString()
                };
                if (paymentData.customerName) {
                  updatePayload.name = paymentData.customerName;
                }
                await supabase
                  .from('customers')
                  .update(updatePayload)
                  .eq('id', existingCustomer.id);
              } else {
                const { data: newCustomer } = await supabase
                  .from('customers')
                  .insert({
                    admin_id: adminId,
                    branch_id: operatingBranchId || null,
                    phone: cleanPhone,
                    name: paymentData.customerName || `Customer (${cleanPhone.slice(-4)})`,
                    visit_count: 1,
                    total_spent: totalAmount,
                    last_visit: new Date().toISOString()
                  })
                  .select('id')
                  .single();
                if (newCustomer) targetCustomerId = newCustomer.id;
              }

              // Khata (Credit) processing
              const khataAmount = paymentData.paymentAmounts['Khata (Credit)'] || 0;
              if (khataAmount > 0 && targetCustomerId) {
                try {
                  // 1. Log transaction
                  const { data: freshCust } = await supabase.from('customers').select('current_balance').eq('id', targetCustomerId).single();
                  const previousBalance = Number(freshCust?.current_balance || 0);
                  const newBalance = previousBalance + Number(khataAmount);

                  await supabase.from('customer_ledger').insert({
                    admin_id: adminId,
                    branch_id: operatingBranchId || null,
                    customer_id: targetCustomerId,
                    bill_id: savedBill?.id,
                    amount: khataAmount,
                    transaction_type: 'debit', // debit means customer owes us more money
                    payment_mode: 'Khata (Credit)',
                    notes: `Credit taken for Bill #${billNumber}`,
                    balance_after: newBalance,
                    created_by: profile?.user_id
                  });
                  
                  // 2. Update customer balance
                  await supabase.from('customers').update({ current_balance: newBalance }).eq('id', targetCustomerId);
                } catch (khataErr) {
                  console.error('[Khata] Failed to update khata balance', khataErr);
                }
              }
            } catch (crmErr) {
              console.warn('[CRM] Failed to save/update customer:', crmErr);
            }
          }
        };

        postSaveTasks();
        broadcastToPole('SETTLED');

      } catch (saveError: any) {
        console.error('Save failed:', saveError);
        
        // Revert local bill counter so number isn't skipped
        const counterKey = `bill_counter_${adminId || 'default'}_${operatingBranchId || 'main'}`;
        const currentCount = parseInt(localStorage.getItem(counterKey) || '1');
        if (currentCount > 0) {
          localStorage.setItem(counterKey, (currentCount - 1).toString());
        }

        toast({
          title: "Save Error",
          description: `Failed to save: ${saveError.message || 'Unknown error'}`,
          variant: "destructive",
          duration: 5000
        });
      }

    } catch (error: any) {
      console.error('Error completing payment:', error);
      toast({
        title: "Payment Error",
        description: error.message || "Failed to save bill. Check connection.",
        variant: "destructive"
      });
    } finally {
      paymentInFlightRef.current = false;
      setCounterBusy(false);
    }
  };




  // --- PERFORMANCE FIX: STABILIZE CALLBACKS ---
  // These refs hold the latest closures of the functions so the memoized cards don't constantly re-render
  const addToCartRef = useRef(addToCart);
  const addToCartWithChipRef = useRef(addToCartWithChip);
  const addToCartWithAmountRef = useRef(addToCartWithAmount);
  const updateQuantityRef = useRef(updateQuantity);

  useEffect(() => {
    addToCartRef.current = addToCart;
    addToCartWithChipRef.current = addToCartWithChip;
    addToCartWithAmountRef.current = addToCartWithAmount;
    updateQuantityRef.current = updateQuantity;
  });

  const stableAddToCart = useCallback((item: Item) => addToCartRef.current(item), []);
  const stableAddToCartWithChip = useCallback((item: Item, chip: string) => addToCartWithChipRef.current(item, chip), []);
  const stableAddToCartWithAmount = useCallback((item: Item, amount: number) => addToCartWithAmountRef.current(item, amount), []);
  const stableUpdateQuantity = useCallback((id: string, change: number) => updateQuantityRef.current(id, change), []);
  // ------------------------------------------

  // Grid layout columns based on display settings
  const GRID_COLS = displaySettings.items_per_row || 3;
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
    </div>;
  }
  return <div className="h-[100dvh] flex overflow-x-hidden max-w-[100vw] bg-[#F6F5F2] dark:bg-[#121518]">
    {/* Main Items Area */}
    <div className="flex-1 p-4 md:p-6 lg:p-8 overflow-hidden max-w-full flex flex-col pb-[72px] md:pb-6">
      <AllBranchesReadOnlyBanner message="Switch to a specific branch to create bills." />
      {/* Pre-rush printer health warning */}
      <PrinterHealthBanner />
      {/* Happy Hour active banner */}
      {activeHappyHourRule && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-amber-300 bg-muted/50 dark:bg-amber-950/30 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs font-semibold mb-1">
          <Sparkles className="w-4 h-4 shrink-0 text-amber-500" />
          <span>Happy Hour Active: <strong>{activeHappyHourRule.name}</strong> — {activeHappyHourRule.discount_percent}% off all items until {activeHappyHourRule.end_time?.slice(0,5) || ''}</span>
        </div>
      )}
      {/* Header & Modes */}
      <div className="flex flex-col gap-2 mb-2 w-full">
        <div className="flex flex-nowrap items-center gap-1.5 w-full overflow-x-auto scrollbar-hide [-ms-overflow-style:none] [scrollbar-width:none]">
          <div className="flex items-center gap-1.5 shrink-0">
            <h1 className="text-xl md:text-2xl font-bold leading-none hidden xs:block">
              {isEditMode ? `Edit Bill - ${editingBill?.bill_no}` : 'Billing'}
            </h1>
            <TableSelector
              selectedTableId={selectedTableId}
              onSelectTable={(tableId, tableNumber) => {
                setSelectedTableId(tableId);
                setSelectedTableNumber(tableNumber);
              }}
            />
          </div>

          <PrinterStatusPanel inline className="shrink-0" />

          {!isEditMode && <Button variant="outline" size="sm" className="shrink-0 gap-1.5"
            disabled={isAllBranchesView || !selectedTableNumber || !cart.some(item => item.quantity > 0)}
            onClick={() => setKitchenSendOpen(true)} title="Send unpaid table order to kitchen">
            <UtensilsCrossed className="h-4 w-4" />Send to kitchen
          </Button>}

          {/* 1-tap Accountant Daily Export */}
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 rounded-xl gap-1.5 border-violet-300 text-violet-700 hover:bg-violet-50 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950/30"
            onClick={handleAccountantExport}
            title="Download today's accountant summary CSV"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-semibold">Accountant</span>
          </Button>

          {/* Customer Pole Display */}
          <Button
            variant="outline"
            size="sm"
            className="shrink-0 rounded-xl gap-1.5 border-sky-300 text-sky-700 hover:bg-sky-50 dark:border-sky-700 dark:text-sky-300 dark:hover:bg-sky-950/30"
            onClick={() => setPoleDialogOpen(true)}
            title="Open Customer Pole Display"
          >
            <Tv2 className="w-4 h-4" />
            <span className="hidden sm:inline text-xs font-semibold">Display</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="shrink-0 rounded-xl gap-1"
            title="Open cash drawer (no sale) — owner will be notified"
            onClick={async () => {
              const ok = await openCashDrawerNoSale(operatingBranchId);
              toast({ title: ok ? 'Drawer opened' : 'Drawer command sent', description: 'Owner has been notified (no-sale).' });
            }}
          >
            💵<span className="hidden md:inline">Open Drawer</span>
          </Button>

          {allowVoidBills && <VoidBillDialog />}

          {isScaleSupported && (
            isScaleConnected ? (
              <Button
                variant="outline"
                size="sm"
                onClick={disconnectScale}
                className="gap-2 shrink-0 rounded-xl transition-all font-semibold border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                title="Disconnect Scale"
              >
                <Scale className="w-4 h-4 text-emerald-500" />
                <span className="hidden sm:inline">{`${scaleWeight.toFixed(3)} kg`}</span>
              </Button>
            ) : (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2 shrink-0 rounded-xl transition-all font-semibold border-slate-200 text-slate-500 hover:bg-slate-50"
                    >
                      <Scale className="w-4 h-4" />
                      <span className="hidden sm:inline">Scale</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56 rounded-xl">
                    {isUsbSupported && (
                      <DropdownMenuItem onClick={connectUSB} className="gap-2 cursor-pointer py-2">
                        <span className="text-lg">🔌</span>
                        <div className="flex flex-col">
                          <span className="font-semibold text-sm">USB Scale</span>
                          <span className="text-[10px] text-muted-foreground">OTG Cable / Desktop</span>
                        </div>
                      </DropdownMenuItem>
                    )}
                    {isBluetoothSupported && (
                      <DropdownMenuItem onClick={connectBluetooth} className="gap-2 cursor-pointer py-2">
                        <span className="text-lg">📶</span>
                        <div className="flex flex-col">
                          <span className="font-semibold text-sm">Bluetooth Scale</span>
                          <span className="text-[10px] text-muted-foreground">Wireless / Mobile</span>
                        </div>
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Native Android Bluetooth Device Picker for Scale */}
                {showScaleNativePicker && (
                  <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setShowScaleNativePicker(false)}>
                    <div className="bg-white dark:bg-zinc-900 rounded-t-2xl sm:rounded-2xl w-full sm:max-w-sm p-4 shadow-2xl" onClick={e => e.stopPropagation()}>
                      <h3 className="font-bold text-base mb-1 flex items-center gap-2"><Scale className="w-4 h-4" /> Select Scale Device</h3>
                      <p className="text-xs text-muted-foreground mb-3">Choose your Bluetooth weighing scale from paired devices</p>
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {scaleNativeDevices.map(device => (
                          <button
                            key={device.address}
                            onClick={() => connectNativeBluetooth(device.address, device.name)}
                            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors text-left"
                          >
                            <span className="text-xl">📶</span>
                            <div>
                              <p className="font-semibold text-sm">{device.name || 'Unknown Device'}</p>
                              <p className="text-[10px] text-muted-foreground">{device.address}</p>
                            </div>
                          </button>
                        ))}
                      </div>
                      <button onClick={() => setShowScaleNativePicker(false)} className="mt-3 w-full py-2 rounded-xl text-sm text-muted-foreground hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">Cancel</button>
                    </div>
                  </div>
                )}
              </>
            )
          )}

          {calciEnabled && (
            <div className="flex items-center p-0.5 bg-muted/30 rounded-xl border border-zinc-200 dark:border-zinc-800 shrink-0">
              <button
                onClick={() => setAppBillingMode('pos')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200",
                  appBillingMode === 'pos' 
                    ? "bg-white dark:bg-zinc-800 text-foreground shadow-sm ring-1 ring-black/5 dark:ring-white/10" 
                    : "text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5"
                )}
              >
                <Grid className="w-3.5 h-3.5 inline-block mr-1" />
                POS
              </button>
              <button
                onClick={() => setAppBillingMode('calci')}
                className={cn(
                  "px-3 py-1 rounded-lg text-xs font-medium transition-all duration-200",
                  appBillingMode === 'calci' 
                    ? "bg-white dark:bg-zinc-800 text-foreground shadow-sm ring-1 ring-black/5 dark:ring-white/10" 
                    : "text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/5"
                )}
              >
                <Calculator className="w-3.5 h-3.5 inline-block mr-1" />
                Calci
              </button>
            </div>
          )}

          {appBillingMode !== 'calci' && (
            <div className="flex bg-muted/60 p-0.5 rounded-lg border shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => handleViewModeChange('grid')}
                className={`h-7 w-7 rounded p-0 transition-all ${viewMode === 'grid' ? 'bg-white dark:bg-gray-800 text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                title="Grid View"
              >
                <Grid className="w-4 h-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => handleViewModeChange('list')}
                className={`h-7 w-7 rounded p-0 transition-all ${viewMode === 'list' ? 'bg-white dark:bg-gray-800 text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </Button>
            </div>
          )}

          {/* Mobile Menu Drawer Trigger */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setMobileMenuOpen(true)}
            className="md:hidden relative rounded-xl h-8 px-2 text-xs shrink-0"
          >
            <UtensilsCrossed className="w-3.5 h-3.5 mr-1" />
            <span>Menu</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setAggregatorDialogOpen(true)}
            className="relative bg-gradient-to-r from-red-500/10 to-orange-500/10 border-red-500/30 text-foreground hover:from-red-500/20 hover:to-orange-500/20 rounded-xl h-8 px-2 text-xs shrink-0"
          >
            <Bell className="w-3.5 h-3.5 mr-1 text-red-500" />
            <span className="hidden sm:inline">Online Orders</span>
            <span className="sm:hidden">Online</span>
            {incomingOrders.length > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white animate-pulse">
                {incomingOrders.length}
              </span>
            )}
          </Button>

          {/* Desktop & Laptop Only Header Shortcut Keys Indicator */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="hidden md:inline-flex items-center gap-1.5 rounded-xl h-8 px-2.5 text-xs font-semibold bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-foreground hover:bg-muted/50 shrink-0 cursor-pointer shadow-sm"
              >
                <Keyboard className="w-3.5 h-3.5 text-amber-500" />
                <span>Keys</span>
                <Badge variant="secondary" className="px-1 py-0 text-[10px] font-mono font-bold bg-muted/500/15 text-amber-700 dark:text-[hsl(var(--primary))] border-amber-500/30">F1-F8</Badge>
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-64 p-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl rounded-2xl">
              <div className="text-xs font-bold mb-2 pb-1.5 border-b flex items-center justify-between">
                <span className="flex items-center gap-1.5"><Keyboard className="w-3.5 h-3.5 text-primary" /> Desktop Shortcuts</span>
                <span className="text-[10px] text-muted-foreground font-mono">F-Keys</span>
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Focus Search:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-amber-600 dark:text-amber-400 text-[10px]">F1</kbd></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Standard POS Mode:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-amber-600 dark:text-amber-400 text-[10px]">F2</kbd></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Calci Math Mode:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-amber-600 dark:text-amber-400 text-[10px]">F3</kbd></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Clear Cart / New Bill:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-amber-600 dark:text-amber-400 text-[10px]">F4</kbd></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Checkout & Print:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[10px]">F5 / F6</kbd></div>
                <div className="flex justify-between items-center"><span className="text-muted-foreground">Park bill / Parked list:</span> <kbd className="bg-muted border border-zinc-200 dark:border-zinc-700 px-1.5 py-0.5 rounded font-mono font-bold text-amber-600 dark:text-amber-400 text-[10px]">F8</kbd></div>
              </div>
            </PopoverContent>
          </Popover>

          {/* Parked bills button */}
          {(heldBillCount > 0 || cart.some(i => i.quantity > 0)) && (
            <button
              type="button"
              onClick={() => setParkedOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-muted/500/15 text-amber-700 dark:text-[hsl(var(--primary))] border border-amber-500/30 text-xs font-bold hover:bg-muted/500/25 transition-all shrink-0 cursor-pointer"
              title="Park this bill or recall a parked one (F8)"
              aria-label={`Parked bills: ${heldBillCount}`}
            >
              <PauseCircle className="w-3.5 h-3.5" />
              <span>Park</span>
              {heldBillCount > 0 && <span  className="text-white rounded-full min-w-4 h-4 px-1 flex items-center justify-center text-[10px] font-extrabold">{heldBillCount}</span>}
            </button>
          )}
          {/* Petty Cash / Quick Drawer Expense */}
          <button
            onClick={() => setPettyCashOpen(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-700 hover:bg-orange-200 dark:hover:bg-orange-900/50 transition-colors shrink-0"
            title="Log quick cash expense"
          >
            <span>💸</span><span className="hidden sm:inline">Expense</span>
          </button>
          <ParkedCartsSheet
            open={parkedOpen}
            onOpenChange={setParkedOpen}
            parked={parkedCarts}
            currentCount={cart.filter(i => i.quantity > 0).length}
            onPark={(note) => { if (parkCurrentCart(note)) setParkedOpen(false); }}
            onRecall={recallParkedCart}
            onDelete={(id) => updateParked(removeParked(parkedCarts, id))}
          />
          <BillingMobileMenuSheet
            open={mobileMenuOpen}
            onOpenChange={setMobileMenuOpen}
            items={items ?? []}
            itemCategories={itemCategories ?? []}
            cart={cart}
            onAddToCart={addToCart}
            onUpdateQuantity={updateQuantity}
            total={getTotalAmount()}
            quickKeys={calciShortcodes}
          />
        </div>
      </div>

      {/* Search and Layout Toggle OR Calci Input */}
      {calciEnabled && appBillingMode === 'calci' ? (
        <div
          ref={calciWrapperRef}
          className={isCalciStretched ? "flex flex-col min-h-0 overflow-hidden" : "mb-4"}
        >
          <div ref={calciToolbarRef} className={cn("flex items-center justify-between px-1 gap-2 shrink-0", isCalciStretched ? "mb-2" : "mb-3")}>
            <div className="bg-zinc-200 dark:bg-zinc-800 p-1 rounded-lg flex items-center shadow-inner">
              <button 
                onClick={() => setCalciMode('num')} 
                className={cn("px-4 py-1.5 text-[11px] uppercase tracking-wider font-bold rounded-md transition-all", calciMode === 'num' ? "bg-white dark:bg-zinc-700 shadow text-primary" : "text-muted-foreground hover:text-foreground")}
              >
                NUM
              </button>
              <button 
                onClick={() => setCalciMode('quick')} 
                className={cn("px-4 py-1.5 text-[11px] uppercase tracking-wider font-bold rounded-md transition-all", calciMode === 'quick' ? "bg-white dark:bg-zinc-700 shadow text-primary" : "text-muted-foreground hover:text-foreground")}
              >
                QUICK
              </button>
            </div>
            {/* Browse Menu shortcut — always visible in Calci mode */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMenuOpen(true)}
              className="text-xs h-8 px-2 gap-1 text-primary"
              title="Browse Menu"
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Browse</span>
            </Button>
                        {/* Full Screen / Split View toggle */}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={toggleCalciFullScreen}
              className="text-xs h-8 px-2.5 gap-1.5 rounded-lg border-zinc-300 dark:border-zinc-700 font-medium shrink-0"
              title={isCalciStretched ? 'Switch to Split View' : 'Switch to Full Screen Keypad'}
            >
              {isCalciStretched ? (
                <Minimize2 className="w-3.5 h-3.5 text-primary" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-primary" />
              )}
            </Button>
          </div>

          <QuickCounterPad
            value={calciInput}
            onChange={setCalciInput}
            onCash={handleFastCash}
            onAddToCart={() => { handleCalciSubmit(calciInput); setCalciInput(''); }}
            busy={counterBusy}
            prices={recentCalciPrices}
            mode={calciMode}
            fullScreen={isCalciStretched}
            onToggleFullScreen={toggleCalciFullScreen}
            cart={cart.filter(i => i.quantity > 0).map(i => ({ id: i.id, name: i.name, quantity: i.quantity, price: (i as any).store_price ?? i.price }))}
            total={getTotalAmount()}
            onOpenCart={() => setPaymentDialogOpen(true)}
            className={isCalciStretched ? "flex-1 min-h-0" : undefined}
          />

        </div>
      ) : (
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 z-10 w-4 h-4 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder={t('billing.searchItems')} value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="!pl-10 pr-24 rounded-full border border-gray-200 dark:border-border py-2 bg-white dark:bg-card dark:text-white" />
          <div className="absolute right-1 top-1/2 -translate-y-1/2">
            <VoiceBillingButton
              items={items.map(i => ({ id: i.id, name: i.name, unit: i.unit }))}
              onIntent={handleVoiceIntent}
            />
          </div>
        </div>
        <Button variant="outline" size="icon" onClick={() => setIsCustomItemOpen(true)} className="shrink-0 border-dashed rounded-full dark:border-border" title={t('billing.addCustomItem')}>
          <Plus className="w-4 h-4" />
        </Button>
      </div>
      )}

      {/* Category Horizontal Scroll */}
      {!(calciEnabled && appBillingMode === 'calci' && isCalciStretched) && (
        <CategoryScrollBar
          categories={itemCategories}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          categoryOrder={displaySettings.category_order}
          items={items}
        />
      )}

      {/* Items Grid - Scrollable */}
      {!(calciEnabled && appBillingMode === 'calci' && isCalciStretched) && (
      <div
        className="flex-1 overflow-y-auto scroll-smooth min-h-0"
        style={{
          paddingBottom: cart.some(i => i.quantity > 0) && !paymentDialogOpen ? '140px' : '80px',
          WebkitOverflowScrolling: 'touch'
        }}
      >
        {viewMode === 'grid' ? (
          <div className={`grid gap-2 p-2 ${displaySettings.items_per_row === 1 ? 'grid-cols-1' : displaySettings.items_per_row === 2 ? 'grid-cols-2' : displaySettings.items_per_row === 3 ? 'grid-cols-3' : displaySettings.items_per_row === 4 ? 'grid-cols-4' : displaySettings.items_per_row === 5 ? 'grid-cols-5' : 'grid-cols-6'}`}>
            {filteredItems.map(item => {
              const cartItem = cart.find(entry => entry.id === item.id);
              const cartQuantity = cartItem ? (canUsePortions(cartItem) ? portionQuantity(cartItem) : cartItem.quantity) : 0;
              return (
                <BillingGridItemCard
                  key={item.id}
                  item={item}
                  cartQuantity={cartQuantity}
                  orderChannel={orderChannel}
                  onAddToCart={stableAddToCart}
                  onAddToCartWithChip={stableAddToCartWithChip}
                  onAddToCartWithAmount={stableAddToCartWithAmount}
                  onUpdateQuantity={stableUpdateQuantity}
                  expiryDays={nearExpiryMap[item.id]?.days ?? null}
                  isFastMover={fastMoverIds.has(item.id)}
                  quickCode={itemCodeMap.get(item.id)}
                />
              );
            })}
          </div>
        ) :
          // List View
          <div className="space-y-2">
            {filteredItems.map(item => {
              const cartItem = cart.find(entry => entry.id === item.id);
              const cartQuantity = cartItem ? (canUsePortions(cartItem) ? portionQuantity(cartItem) : cartItem.quantity) : 0;
              return (
                <BillingListItemCard
                  key={item.id}
                  item={item}
                  cartQuantity={cartQuantity}
                  orderChannel={orderChannel}
                  onAddToCart={stableAddToCart}
                  onAddToCartWithChip={stableAddToCartWithChip}
                  onAddToCartWithAmount={stableAddToCartWithAmount}
                  onUpdateQuantity={stableUpdateQuantity}
                  expiryDays={nearExpiryMap[item.id]?.days ?? null}
                  isFastMover={fastMoverIds.has(item.id)}
                  quickCode={itemCodeMap.get(item.id)}
                />
              );
            })}
          </div>}
      </div>
      )}
    </div>

    {/* Mobile Floating Cart - Rendered via Portal to bypass overflow-x-hidden parent */}
    {cart.some(i => i.quantity > 0) && !paymentDialogOpen && createPortal(
      <div className="fixed bottom-[72px] left-0 right-0 md:hidden z-[9999] px-3 pb-2 pointer-events-none">
        <div className="bg-card dark:bg-card border border-border rounded-xl shadow-2xl px-4 py-3 pointer-events-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 text-foreground">
              <ShoppingCart className="w-5 h-5 text-[hsl(var(--primary))]" />
              <span className="font-bold text-lg text-foreground">
                {cart.filter(i => i.quantity > 0).length} {cart.filter(i => i.quantity > 0).length === 1 ? 'item' : 'items'}
              </span>
              <span className="font-bold text-xl text-foreground">₹{total.toFixed(2)}</span>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={clearCart} className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-full">
                <Trash2 className="w-5 h-5" />
              </Button>
              <Button 
                onClick={() => {
                  setPaymentDialogOpen(false);
                  if (quickBillEnabled) {
                    setTimeout(() => executeFastCash(), 30);
                  } else {
                    setTimeout(() => setPaymentDialogOpen(true), 30);
                  }
                }} 
                
                className="h-9 px-5 text-white hover:opacity-90 font-bold rounded-full shadow-md"
              >
                Pay
              </Button>
            </div>
          </div>
        </div>
      </div>,
      document.body
    )}

    {/* Desktop Cart Section */}
    <div className="hidden md:flex w-96 bg-muted/30 border-l border-border dark:bg-[#1A1D21] dark:border-[#282C32] shadow-2xl flex-col">
      <div className="p-4 border-b border-border dark:border-[#282C32]">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center text-gray-900 dark:text-white">
            <ShoppingCart className="w-5 h-5 mr-2 text-[hsl(var(--primary))]" />
            Cart ({cart.filter(i => i.quantity > 0).length})
          </h2>
          {cart.some(i => i.quantity > 0) && <Button variant="ghost" size="sm" onClick={clearCart} className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30">
            <Trash2 className="w-4 h-4" />
          </Button>}
        </div>
      </div>

      {/* Channel selector (Store, Zomato, Swiggy) */}
      <div className="px-4 py-2 border-b border-border dark:border-[#282C32] bg-muted/60 dark:bg-[#22262B]/60">
        <div className="flex rounded-lg bg-muted p-1 gap-1">
          <button
            onClick={() => handleChannelChange('store')}
            className={cn(
              "flex-1 text-[11px] py-1.5 rounded-md font-medium transition-all",
              orderChannel === 'store'
                ? "bg-background shadow-sm text-foreground font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            🏪 Store
          </button>
          <button
            onClick={() => handleChannelChange('zomato')}
            className={cn(
              "flex-1 text-[11px] py-1.5 rounded-md font-medium transition-all",
              orderChannel === 'zomato'
                ? "bg-red-500 shadow-sm text-white font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            🍅 Zomato
          </button>
          <button
            onClick={() => handleChannelChange('swiggy')}
            className={cn(
              "flex-1 text-[11px] py-1.5 rounded-md font-medium transition-all",
              orderChannel === 'swiggy'
                ? "bg-orange-500 shadow-sm text-white font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            🍊 Swiggy
          </button>
        </div>
      </div>

      {/* Cart Items */}
      <div className="flex-1 overflow-y-auto p-4">
        {cart.length === 0 ? <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted dark:bg-[#22262B] flex items-center justify-center">
            <ShoppingCart className="w-8 h-8 text-[hsl(var(--primary))]" />
          </div>
          <p className="text-gray-600 dark:text-gray-300 font-medium">Your cart is empty</p>
          <p className="text-gray-400 text-sm mt-1">Add items to get started</p>
        </div> : <div className="space-y-3">
          {cart.map(item => <div key={item.id} className={`${String(item.id).startsWith('calci-') ? 'bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800' : 'bg-white dark:bg-card border-border dark:border-border'} rounded-2xl p-4 shadow-sm border transition-all hover:shadow-md`}>
            <div className="flex justify-between items-start mb-3">
              <h3 className="font-bold text-sm flex-1 text-gray-800 dark:text-white flex items-center gap-1.5 flex-wrap">
                {String(item.id).startsWith('calci-') && <span className="inline-flex items-center mr-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-800 dark:text-amber-200 align-middle"><Calculator className="w-2.5 h-2.5 mr-0.5" />CALCI</span>}
                <span>{item.name}</span>
                {(() => {
                  const badge = getKOTStatusBadgeInfo((item as any).status || 'unsent');
                  return (
                    <Badge variant={badge.variant} className={badge.className}>
                      <span className={cn("w-1.5 h-1.5 rounded-full", badge.dotColor)} />
                      {badge.label}
                    </Badge>
                  );
                })()}
              </h3>
              <Button variant="ghost" size="sm" onClick={() => removeFromCart(item.id)} className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 ml-2 rounded-full h-8 w-8 p-0">
                <X className="w-4 h-4" />
              </Button>
            </div>

            {canUsePortions(item) && (
              <div className="mb-3 flex items-center gap-2" aria-label={`Portion size for ${item.portion_original_name || item.name}`}>
                <span className="text-xs font-semibold text-muted-foreground">Size</span>
                {(['Half', 'Full'] as PortionSize[]).map(size => (
                  <Button
                    key={size} type="button" size="sm"
                    variant={getPortionSize(item) === size ? 'default' : 'outline'}
                    aria-pressed={getPortionSize(item) === size}
                    onClick={() => handlePortionChange(item.id, size)}
                    className="h-7 flex-1 rounded-full px-2 text-[11px] font-bold"
                  >
                    {size} · ₹{portionUnitPrice(item.price, size).toFixed(2)}
                  </Button>
                ))}
              </div>
            )}

            <div className="flex justify-between items-center">
              <span className="font-bold text-sm flex items-baseline gap-1.5">
                {(item as any).is_happy_hour && (item as any).original_price != null && (
                  <span className="text-xs font-medium text-muted-foreground line-through" data-testid="hh-original-price">₹{(item as any).original_price}</span>
                )}
                <span className="text-foreground dark:text-white font-bold">
                  ₹{portionUnitPrice(item.price, getPortionSize(item)).toFixed(2)}</span>/{canUsePortions(item) ? getPortionSize(item) : item.base_value && item.base_value > 1 ? `${item.base_value}${getShortUnit(item.unit)}` : getShortUnit(item.unit)}
              </span>

              <div className="flex items-center space-x-2 bg-gray-100 dark:bg-gray-600 rounded-full p-1">
                <Button variant="ghost" size="sm" onClick={() => updateQuantity(item.id, -1)} className="h-8 w-8 p-0 rounded-full bg-[hsl(var(--btn-decrement))] text-white hover:opacity-80 shadow-sm">
                  <Minus className="w-4 h-4" />
                </Button>

                {editingQuantity === item.id ? <div className="flex items-center space-x-1">
                  <Input 
                    type="number" 
                    step="any"
                    value={tempQuantity} 
                    onChange={e => setTempQuantity(e.target.value)} 
                    placeholder={getShortUnit(item.unit)}
                    className="w-16 h-8 text-center px-1 rounded-lg" 
                    autoFocus 
                  />
                  <Button variant="ghost" size="sm" onClick={() => saveQuantity(item.id)} className="h-6 w-6 p-0 rounded-full bg-[hsl(var(--btn-increment))] text-white">
                    <Check className="w-3 h-3" />
                  </Button>
                </div> : <span className="font-bold min-w-[40px] text-center cursor-pointer hover:bg-white dark:hover:bg-gray-500 rounded-full px-3 py-1 transition-colors" onClick={() => startEditingQuantity(item.id, canUsePortions(item) ? portionQuantity(item) : item.quantity)}>
                  {canUsePortions(item) ? portionQuantity(item) : item.quantity}
                </span>}

                <Button variant="ghost" size="sm" onClick={() => updateQuantity(item.id, 1)} className="h-8 w-8 p-0 rounded-full bg-[hsl(var(--btn-increment))] text-white hover:opacity-80 shadow-sm">
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="flex justify-end mt-3 pt-2 border-t border-border dark:border-border">
              <span className="text-sm font-bold text-foreground">
                Total: ₹{portionLineTotal(item).toFixed(2)}
              </span>
            </div>
          </div>)}
        </div>}
      </div>

      {/* Checkout Summary & Pay CTA */}
      {cart.some(i => i.quantity > 0) && (
        <div className="p-4 border-t border-border dark:border-[#282C32] space-y-3 shrink-0">
          <div className="bg-muted rounded-xl p-4 dark:bg-[#22262B] space-y-1.5 text-sm">
            <div className="flex justify-between text-gray-600 dark:text-gray-300">
              <span>Items ({cart.filter(i => i.quantity > 0).length})</span>
              <span className="tabular-nums font-medium">₹{total.toFixed(0)}</span>
            </div>
            <div className="flex justify-between items-center font-bold text-lg pt-2 border-t border-border dark:border-[#282C32] text-gray-900 dark:text-white">
              <span>Total</span>
              <span className="tabular-nums font-bold text-foreground">₹{total.toFixed(0)}</span>
            </div>
          </div>
          <Button
            onClick={() => {
              setPaymentDialogOpen(false);
              if (quickBillEnabled) {
                setTimeout(() => executeFastCash(), 30);
              } else {
                setTimeout(() => setPaymentDialogOpen(true), 30);
              }
            }}
            
            className="text-white font-bold rounded-xl py-3.5 w-full h-auto hover:opacity-90 transition-opacity shadow-sm"
          >
            Pay ₹{total.toFixed(0)}
          </Button>
        </div>
      )}
    </div>

    {/* Unassigned Quick Key Dialog for Quick Mode */}
    <Dialog open={unassignedQuickKeyOpen} onOpenChange={setUnassignedQuickKeyOpen}>
      <DialogContent className="max-w-md bg-card border shadow-xl rounded-2xl p-6">
        <DialogHeader className="pb-2 border-b">
          <DialogTitle className="text-lg font-bold flex items-center gap-2 text-amber-600 dark:text-amber-400">
            ⚠️ Code #{unassignedCodeInfo?.code} Unassigned
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            No item is assigned to Quick Code #{unassignedCodeInfo?.code}.
          </DialogDescription>
        </DialogHeader>

        <div className="py-4 space-y-3">
          <p className="text-sm text-foreground">
            Do you want to proceed with <span className="font-bold text-primary">₹{unassignedCodeInfo?.price}</span> as a Custom Item?
          </p>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-2 pt-2 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setUnassignedQuickKeyOpen(false);
              setUnassignedCodeInfo(null);
            }}
            className="text-xs"
          >
            Cancel
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const code = unassignedCodeInfo?.code;
              setUnassignedQuickKeyOpen(false);
              setUnassignedCodeInfo(null);
              navigate('/settings');
              toast({
                title: `Assign Code #${code}`,
                description: 'You can assign item shortcodes in Shop Settings.'
              });
            }}
            className="text-xs border border-blue-300 text-blue-700 dark:text-blue-300"
          >
            Assign Key #{unassignedCodeInfo?.code}
          </Button>

          <Button
            size="sm"
            onClick={() => {
              if (unassignedCodeInfo) {
                const price = unassignedCodeInfo.price;
                const qty = unassignedCodeInfo.qty || 1;
                setCart(prev => {
                  // Consolidate: if a calci item with the same price exists, increment qty
                  const existingIdx = prev.findIndex(ci => String(ci.id).startsWith('calci-') && ci.price === price);
                  if (existingIdx >= 0) {
                    return prev.map((item, idx) => idx === existingIdx
                      ? { ...item, quantity: item.quantity + qty }
                      : item
                    );
                  }
                  // Otherwise create a new calci item
                  const tempId = `calci-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                  const newItem: CartItem = {
                    id: tempId,
                    name: `Item`,
                    item_name_override: `Item`,
                    price: price,
                    quantity: qty,
                    is_active: true,
                    unit: 'pcs',
                    base_value: 1,
                    is_tax_inclusive: true,
                    tax_rate_id: null,
                    store_price: price
                  };
                  return [...prev, newItem];
                });
                toast({
                  title: 'Added Custom Item',
                  description: `Added ₹${unassignedCodeInfo.price} to cart.`
                });
              }
              setUnassignedQuickKeyOpen(false);
              setUnassignedCodeInfo(null);
            }}
            className="bg-primary text-white text-xs font-bold"
          >
            Yes, Add ₹{unassignedCodeInfo?.price}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    {/* Loyalty Badge & Redeem toggle – shown when a customer is resolved */}
    {loyaltyPoints > 0 && (
      <div className="mx-4 mb-2">
        <LoyaltyBadge
          points={loyaltyPoints}
          redeemValue={Math.floor(loyaltyPoints / 10)}
          redeeming={loyaltyRedeemActive}
          onToggleRedeem={() => setLoyaltyRedeemActive(v => !v)}
        />
      </div>
    )}

    {/* Petty Cash Quick-Add – log drawer expense without leaving billing */}
    {pettyCashOpen && (
      <AddExpenseDialog onExpenseAdded={() => setPettyCashOpen(false)} />
    )}

    {/* Payment Dialog */}
    <Dialog open={kitchenSendOpen} onOpenChange={open => {
      if (kitchenSending || (!open && kitchenDraftRef.current)) return;
      setKitchenSendOpen(open);
    }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Send Table {selectedTableNumber} to kitchen?</DialogTitle>
          <DialogDescription>
            This saves an unpaid order and opens Table Billing. No payment or stock deduction happens now.
            Keep kitchen auto-print on to print there; do not also print the same KOT from the waiter.
          </DialogDescription>
        </DialogHeader>
        <Button onClick={sendCounterToKitchen} disabled={kitchenSending}>
          <UtensilsCrossed className="mr-2 h-4 w-4" />
          {kitchenSending ? 'Sending…' : kitchenDraftRef.current ? 'Retry same order' : 'Send to kitchen'}
        </Button>
      </DialogContent>
    </Dialog>
    <CompletePaymentDialog 
      nearExpiry={nearExpiryMap}
      open={paymentDialogOpen} 
      onOpenChange={setPaymentDialogOpen} 
      cart={cart} 
      paymentTypes={paymentTypes} 
      additionalCharges={additionalCharges} 
      onUpdateQuantity={updateQuantity} 
      onRemoveItem={removeFromCart} 
      onCompletePayment={handleCompletePayment} 
      whatsappEnabled={whatsappEnabled} 
      whatsappShareMode={whatsappShareMode} 
      khataEnabled={khataEnabled}
      gstEnabled={gstSettings.enabled} 
      taxRatesMap={gstSettings.taxRatesMap} 
      showOrderType={showOrderType} 
      defaultOrderType={defaultOrderType} 

      autoPrintEnabled={(localStorage.getItem(operatingBranchId ? `hotel_pos_auto_print_${operatingBranchId}` : 'hotel_pos_auto_print') ?? localStorage.getItem('hotel_pos_auto_print')) !== 'false'} 
      loyaltyDiscount={loyaltyRedeemActive ? Math.floor(loyaltyPoints / 10) : 0}
      loyaltyPoints={loyaltyPoints}
    />

    {/* Printer Error Dialog */}
    <PrinterErrorDialog
      open={printerErrorOpen}
      onOpenChange={setPrinterErrorOpen}
      errorMessage={printerErrorMessage}
      onRetry={handleRetryPrint}
      onSaveWithoutPrint={handleSaveWithoutPrint}
      isRetrying={isRetryingPrint}
    />

    {/* Floating Printer Status / Test / Diagnostics Panel Removed in favor of inline header panel */}
    {/* Food Aggregator Modal */}
    <Dialog open={aggregatorDialogOpen} onOpenChange={setAggregatorDialogOpen}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-card border shadow-2xl rounded-2xl p-0">
        <DialogHeader className="p-6 bg-gradient-to-r from-red-500/10 via-orange-500/5 to-orange-500/10 border-b">
          <DialogTitle className="text-xl font-bold flex items-center gap-2">
            🍕 Food Aggregators (Zomato & Swiggy)
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-1">
            Accept incoming online delivery orders directly to the KDS, or parse copied receipt text to load items into the POS instantly.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-800">
          {/* Column 1: Live Feed */}
          <div className="space-y-4 pb-6 md:pb-0">
            <h3 className="font-bold text-sm flex items-center justify-between text-gray-800 dark:text-gray-200">
              ⚡ Live Incoming Feed
              <span className="text-[10px] text-green-500 font-semibold flex items-center gap-1 animate-pulse">
                ● Live Syncing
              </span>
            </h3>
            
            {incomingOrders.length === 0 ? (
              <div className="text-center py-10 border border-dashed rounded-2xl bg-muted/20">
                <Bell className="w-8 h-8 text-gray-400 mx-auto mb-2 animate-bounce" />
                <p className="text-xs font-semibold text-muted-foreground">Waiting for new orders...</p>
                <p className="text-[10px] text-gray-400 mt-1">Orders auto-generate periodically</p>
              </div>
            ) : (
              <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                {incomingOrders.map(order => (
                  <div key={order.id} className={cn(
                    "p-3 rounded-xl border transition-all duration-200 shadow-sm hover:shadow-md",
                    order.channel === 'zomato' 
                      ? "bg-red-50/50 dark:bg-red-950/10 border-red-100 dark:border-red-900/30" 
                      : "bg-orange-50/50 dark:bg-orange-950/10 border-orange-100 dark:border-orange-900/30"
                  )}>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <Badge className={order.channel === 'zomato' ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-orange-500 hover:bg-orange-600 text-white'}>
                          {order.channel === 'zomato' ? '🍅 Zomato' : '🍊 Swiggy'}
                        </Badge>
                        <span className="font-mono font-bold text-xs ml-2 text-gray-700 dark:text-gray-300">{order.orderId}</span>
                      </div>
                      <span className="text-[10px] text-muted-foreground">{order.time}</span>
                    </div>
                    
                    <p className="text-xs font-medium text-gray-800 dark:text-gray-200 mb-2">Cust: {order.customerName}</p>
                    
                    <div className="text-[11px] text-muted-foreground space-y-0.5 border-t border-b border-gray-100 dark:border-gray-800/50 py-1.5 mb-2">
                      {order.items.map((item: any, idx: number) => (
                        <div key={idx} className="flex justify-between">
                          <span>{item.name}</span>
                          <span className="font-bold">x{item.quantity}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-primary">₹{order.total || 0}</span>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => {
                            setCart([]);
                            order.items.forEach((oi: any) => {
                              const dbItem = items.find(it => (it.name || '').toLowerCase() === oi.name.toLowerCase() || (it.name || '').toLowerCase().includes(oi.name.toLowerCase()));
                              if (dbItem) {
                                const storePrice = dbItem.price;
                                const channelPrice = getChannelPrice(dbItem, order.channel);
                                setCart(prev => [...prev, {
                                  ...dbItem,
                                  store_price: storePrice,
                                  price: channelPrice,
                                  quantity: oi.quantity
                                }]);
                              }
                            });
                            handleChannelChange(order.channel);
                            setAggregatorDialogOpen(false);
                            toast({
                              title: "Loaded to POS",
                              description: `Loaded ${order.channel === 'zomato' ? 'Zomato' : 'Swiggy'} order ${order.orderId} into your cart.`
                            });
                          }}
                          className="h-7 text-[10px] px-2"
                        >
                          Load to POS
                        </Button>
                        <Button 
                          size="sm" 
                          onClick={() => acceptOrderToKDS(order)}
                          className={cn(
                            "h-7 text-[10px] px-2 text-white border-0",
                            order.channel === 'zomato' ? 'bg-red-500 hover:bg-red-600' : 'bg-orange-500 hover:bg-orange-600'
                          )}
                        >
                          Accept & KDS
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Order Paste Parser */}
          <div className="space-y-4 pt-6 md:pt-0 md:pl-6">
            <h3 className="font-bold text-sm flex items-center gap-1.5 text-gray-800 dark:text-gray-200">
              <Clipboard className="w-4 h-4 text-primary" />
              Manual Order Paste Parser
            </h3>
            
            <div className="space-y-3">
              <Label className="text-xs text-muted-foreground block">
                Copy receipt/order text from Swiggy or Zomato portal, paste it here, and ZenPOS will automatically parse items, quantities, and prices:
              </Label>
              <Textarea 
                value={pasteText}
                onChange={e => setPasteText(e.target.value)}
                placeholder="Example:&#10;Order #SW-248194&#10;1 x Veg Biryani&#10;2 x Butter Naan"
                rows={7}
                className="font-mono text-xs p-3"
              />
              
              <Button 
                onClick={parsePasteOrder} 
                className="w-full bg-gradient-to-r from-primary to-primary/95 text-white font-bold h-9 text-xs"
              >
                📥 Parse & Load to POS
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    
    <CustomItemDialog 
      open={isCustomItemOpen} 
      onOpenChange={setIsCustomItemOpen} 
      onAdd={handleAddCustomItem} 
    />
    {activeShift && (
      <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 text-xs bg-card border border-border shadow-lg rounded-full px-3 py-1.5">
        <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
        <span className="font-semibold text-success">{(activeShift as any).shift_name || 'Active Shift'}</span>
        <span className="text-muted-foreground">· {new Date(activeShift.opened_at).toLocaleTimeString('en-IN', {hour:'2-digit', minute:'2-digit'})}</span>
        <button
          type="button"
          onClick={() => setSafeDropOpen(true)}
          className="ml-1 text-xs font-bold text-primary hover:underline"
        >Safe drop</button>
        <span className="text-muted-foreground">·</span>
        <button
          type="button"
          onClick={() => setZReportOpen(true)}
          className="text-xs font-bold text-primary hover:underline"
        >Close & Handover</button>
      </div>
    )}

    {zReportOpen && <ZReportDialog open={zReportOpen} onOpenChange={setZReportOpen} />}
    {safeDropOpen && activeShift && (
      <SafeDropDialog open={safeDropOpen} onOpenChange={setSafeDropOpen} shiftId={activeShift.id} shiftName={(activeShift as any).shift_name} />
    )}

    {/* Customer Pole Display pairing dialog */}
    <Dialog open={poleDialogOpen} onOpenChange={setPoleDialogOpen}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Tv2 className="w-5 h-5 text-sky-500" /> Customer Display</DialogTitle>
          <DialogDescription>Open on a second screen or let customers scan to view their order live.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <Button className="w-full gap-2" onClick={() => { window.open(getPoleDisplayUrl(), 'ZenPOS_Pole', 'width=1024,height=768'); }}>
            <Tv2 className="w-4 h-4" /> Open in New Window
          </Button>
          {poleQrDataUrl ? (
            <div className="flex flex-col items-center gap-2 p-3 rounded-xl border border-border bg-muted/30">
              <p className="text-xs text-muted-foreground font-semibold">Scan with any phone on the same network</p>
              <img src={poleQrDataUrl} alt="Pole Display QR" className="rounded-lg" width={160} height={160} />
              <p className="text-[10px] text-muted-foreground text-center break-all">{getPoleDisplayUrl()}</p>
            </div>
          ) : (
            <div className="flex items-center justify-center h-20 text-muted-foreground text-sm">Generating QR…</div>
          )}
        </div>
      </DialogContent>
    </Dialog>

    {overnightShift && (
      <OvernightShiftWarningDialog
        open={showOvernightWarning}
        onOpenChange={setShowOvernightWarning}
        shift={overnightShift}
        adminId={adminId || ''}
        branchId={operatingBranchId || profile?.id || ''}
        onReconciledAndReady={(handoverFloat) => {
          setShowOvernightWarning(false);
          setOvernightShift(null);
          setActiveShift(null);
          if (handoverFloat > 0) setLastShiftHandover({ amount: handoverFloat });
          setShowShiftModal(true);
        }}
      />
    )}
    <Dialog open={showShiftModal} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Start Your Shift</DialogTitle>
          <DialogDescription>
            Enter the opening cash in the drawer to begin billing for this branch.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="flex flex-wrap gap-2 mb-1">
            {['Morning (Shift 1)', 'Evening (Shift 2)', 'Night (Shift 3)', 'General Shift'].map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setShiftName(s)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                  shiftName === s ? 'bg-primary text-primary-foreground border-primary' : 'border-muted-foreground/30 text-muted-foreground hover:border-primary/60'
                }`}
              >{s}</button>
            ))}
          </div>
          {lastShiftHandover && (
            <div className="bg-primary/10 border border-primary/30 rounded-xl p-3 text-sm">
              <p className="font-semibold text-primary">Previous shift left ₹{lastShiftHandover.amount.toLocaleString('en-IN')} in drawer</p>
              <button
                type="button"
                className="mt-2 text-xs border border-border rounded px-2 py-1 hover:bg-muted"
                onClick={() => setOpeningCash(String(lastShiftHandover.amount))}
              >
                Use ₹{lastShiftHandover.amount.toLocaleString('en-IN')} as Opening Float
              </button>
            </div>
          )}
          <Label htmlFor="opening-cash">Opening Cash (₹)</Label>
          <Input
            id="opening-cash"
            type="number"
            inputMode="decimal"
            placeholder="0.00"
            value={openingCash}
            onChange={(e) => setOpeningCash(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Count the drawer before you start. Starting the shift records this amount as received by {profile?.name || 'you'} on this login.
          </p>
          <Button className="w-full" onClick={handleOpenShift} disabled={openingShiftLoading}>
            {openingShiftLoading ? 'Starting…' : 'Start Shift'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  </div>;
};
export default Billing;


