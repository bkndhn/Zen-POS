import React, { useState, useEffect } from 'react';
import { DISCOUNT_PRESETS, discountAmountFor, tenderSuggestions } from "@/utils/quickTender";
import { hapticSuccess, hapticWarning } from '@/utils/haptics';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Plus, Minus, Trash2, Percent, ChevronDown, ChevronUp, MessageCircle } from 'lucide-react';
import { getShortUnit, formatStoredQuantity, isWeightOrVolumeUnit, convertToInventoryUnit } from '@/utils/timeUtils';
import { isValidPhoneNumber } from '@/utils/whatsappBillShare';
import { toast } from '@/hooks/use-toast';
import { CustomerQuickLookup } from '@/components/CustomerQuickLookup';
import { suggestedClearancePct } from '@/utils/expiryPricing';
import { GatewayCollectDialog } from '@/components/GatewayCollectDialog';
import { useGatewayChannels } from '@/hooks/useGatewayChannels';
import { useBranch } from '@/contexts/BranchContext';
import { pickGatewayTender, receivedMatchesBill } from '@/utils/gatewayChannels';

/** Must match the staff discount cap enforced in secure_create_bill. */
const STAFF_MAX_DISCOUNT_PCT = 20;


const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  unit?: string;
  base_value?: number;
  quantity_step?: number;
  stock_quantity?: number;
  unlimited_stock?: boolean;
  selling_unit?: string;
  inventory_unit?: string;
  tax_rate_id?: string | null;
  is_tax_inclusive?: boolean;
  hsn_code?: string | null;
}

interface PaymentType {
  id: string;
  payment_type: string;
  is_disabled: boolean;
  is_default: boolean;
}

interface AdditionalCharge {
  id: string;
  name: string;
  charge_type: 'fixed' | 'per_unit' | 'percentage';
  amount: number;
  unit?: string;
  description?: string;
  is_active: boolean;
  is_default: boolean;
}

interface CompletePaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cart: CartItem[];
  paymentTypes: PaymentType[];
  additionalCharges: AdditionalCharge[];
  onUpdateQuantity: (itemId: string, change: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCompletePayment: (paymentData: {
    paymentMethod: string;
    paymentAmounts: Record<string, number>;
    discount: number;
    discountType: 'flat' | 'percentage';
    additionalCharges: { name: string; amount: number; enabled: boolean }[];
    finalItems?: any[];
    customerMobile?: string;
    customerName?: string;
    sendWhatsApp?: boolean;
    customerGstin?: string;
    orderType?: 'dine_in' | 'parcel';
    printAction?: 'print' | 'no-print';
  }) => void | Promise<void> | Promise<any>;
  whatsappEnabled?: boolean;
  whatsappShareMode?: 'text' | 'image';
  khataEnabled?: boolean;
  gstEnabled?: boolean;
  showOrderType?: boolean;
  defaultOrderType?: 'dine_in' | 'parcel';
  taxRatesMap?: Record<string, { rate: number; name: string; cess: number; hsn_code: string }>;
  autoPrintEnabled?: boolean;
  /** Pre-computed loyalty discount amount to pre-fill (₹) */
  loyaltyDiscount?: number;
  loyaltyPoints?: number;
  nearExpiry?: Record<string, { days: number }>;
}

// Strong name validation logic (excludes dummy words, repetitive/sequential characters)
export const isValidCustomerName = (name: string): boolean => {
  const cleaned = name.trim().toLowerCase();
  if (!cleaned) return false;
  if (cleaned.length < 3) return false;
  
  // 1. Block repetitive characters (e.g. AAAA, XXXX, zzzz)
  if (/([a-z])\1{2,}/i.test(cleaned)) return false; 
  
  // 2. Block sequential characters (e.g. abcd, xyz)
  const sequences = [
    'abcd', 'bcde', 'cdef', 'defg', 'efgh', 'fghi', 'ghij', 'hijk', 'ijkl', 'jklm', 
    'klmn', 'lmno', 'mnop', 'nopq', 'opqr', 'pqrs', 'qrst', 'rstu', 'stuv', 'tuvw', 
    'uvwx', 'vwxy', 'wxyz'
  ];
  if (sequences.some(seq => cleaned.includes(seq))) return false;

  // 3. Block common fake/dummy names
  const dummyNames = [
    'test', 'name', 'customer', 'guest', 'admin', 'user', 'dummy', 'fake', 
    'none', 'null', 'temp', 'restaurant', 'hotel', 'shop', 'staff', 'waiter', 
    'cashier', 'owner', 'manager', 'asdf', 'qwer'
  ];
  if (dummyNames.some(dummy => cleaned === dummy || cleaned.includes(dummy))) return false;
  
  // 4. Require only letters, spaces, dots, dashes
  if (!/^[a-zA-Z\s.-]+$/.test(name)) return false;

  return true;
};

export const CompletePaymentDialog: React.FC<CompletePaymentDialogProps> = ({
  open,
  onOpenChange,
  cart,
  paymentTypes,
  additionalCharges,
  onUpdateQuantity,
  onRemoveItem,
  onCompletePayment,
  whatsappEnabled = false,
  whatsappShareMode = 'text',
  khataEnabled = false,
  gstEnabled = false,
  showOrderType = false,
  defaultOrderType,
  taxRatesMap = {},
  autoPrintEnabled = false,
  loyaltyDiscount = 0,
  loyaltyPoints = 0,
  nearExpiry,
}) => {
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, number>>({});
  const [discount, setDiscount] = useState(loyaltyDiscount ?? 0);
  const [discountType, setDiscountType] = useState<'flat' | 'percentage'>(loyaltyDiscount > 0 ? 'flat' : 'flat');

  const [selectedCharges, setSelectedCharges] = useState<Record<string, boolean>>({});
  const [itemTotalOverrides, setItemTotalOverrides] = useState<Record<string, number>>({});
  const [chargeAmountOverrides, setChargeAmountOverrides] = useState<Record<string, number>>({});
  const [itemQuantityOverrides, setItemQuantityOverrides] = useState<Record<string, number>>({});
  const [showDiscount, setShowDiscount] = useState(false);
  const [customerMobile, setCustomerMobile] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [sendWhatsApp, setSendWhatsApp] = useState(false);
  const [customerGstin, setCustomerGstin] = useState('');
  const [splitWays, setSplitWays] = useState(1);
  const [orderType, setOrderType] = useState<'dine_in' | 'parcel'>(defaultOrderType || 'dine_in');
  const { adminProfileId, profile } = useAuth();
  // Walk-in auto-confirm QR (only when the owner switched it on for walk-in bills)
  const gateway = useGatewayChannels();
  const { operatingBranchId } = useBranch();
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [gatewayPaid, setGatewayPaid] = useState<{ amount: number; transactionId: string } | null>(null);
  // A received payment belongs to this bill only; forget it once the bill is done and the cart is empty.
  useEffect(() => { if (cart.length === 0) setGatewayPaid(null); }, [cart.length]);

  // When dialog opens, sync orderType to configured default (per branch)
  useEffect(() => {
    if (open) {
      setOrderType(defaultOrderType || 'dine_in');
    }
  }, [open, defaultOrderType]);

  const hasInitialized = React.useRef(false);

  // Get total quantity for charges (smart count: 1 for weighted items, sum for pieces)
  const getSmartTotalQuantity = () => {
    return cart.reduce((qty, item) => {
      const effectiveQty = getEffectiveQty(item);
      if (effectiveQty <= 0) return qty;
      if (isWeightOrVolumeUnit(item.unit)) {
        return qty + 1;
      }
      return qty + effectiveQty;
    }, 0);
  };

  // Get effective quantity for an item
  const getEffectiveQty = (item: CartItem) => {
    return itemQuantityOverrides[item.id] !== undefined ? itemQuantityOverrides[item.id] : item.quantity;
  };

  // Handle +/- button clicks - update local state
  const handleQuantityChange = (itemId: string, change: number) => {
    const currentItem = cart.find(item => item.id === itemId);
    if (!currentItem) return;

    setItemQuantityOverrides(prev => {
      const currentQty = prev[itemId] !== undefined ? prev[itemId] : currentItem.quantity;
      const step = currentItem.quantity_step || 1;
      const actualChange = change > 0 ? step : -step;
      const newQty = Math.max(0, currentQty + actualChange);

      // Check stock limit if stock tracking is active
      if (change > 0 && currentItem.unlimited_stock === false && currentItem.stock_quantity !== undefined) {
        const sellUnit = currentItem.selling_unit || currentItem.unit;
        const invUnit = currentItem.inventory_unit;
        const targetInInvUnit = convertToInventoryUnit(newQty, sellUnit, invUnit);
        if (targetInInvUnit > currentItem.stock_quantity) {
          toast({
            title: "🚫 Stock Limit Exceeded",
            description: `Cannot add more of ${currentItem.name}. Only ${formatStoredQuantity(currentItem.stock_quantity, invUnit || currentItem.unit)} available in stock.`,
            variant: "destructive"
          });
          return prev;
        }
      }

      return { ...prev, [itemId]: newQty };
    });
  };

  // Calculate item-level inclusive/exclusive taxes and summarize
  const { totalExclusiveTax, taxSummaryEntries } = React.useMemo(() => {
    let totalExclusiveTax = 0;
    const rateGroups: Record<string, { name: string; rate: number; taxable: number; tax: number }> = {};

    cart.forEach(item => {
      const effectiveQty = itemQuantityOverrides[item.id] !== undefined ? itemQuantityOverrides[item.id] : item.quantity;
      if (effectiveQty <= 0) return;

      const baseValue = item.base_value || 1;
      const lineTotal = itemTotalOverrides[item.id] !== undefined 
        ? itemTotalOverrides[item.id] 
        : (effectiveQty / baseValue) * item.price;

      const taxRateId = item.tax_rate_id;
      const taxRateInfo = (taxRateId && taxRatesMap) ? taxRatesMap[taxRateId] : null;

      if (gstEnabled && taxRateInfo) {
        const rate = taxRateInfo.rate;
        const cess = taxRateInfo.cess || 0;
        const totalRate = rate + cess;
        const isInclusive = item.is_tax_inclusive !== false;

        let taxable = lineTotal;
        let tax = 0;

        if (isInclusive) {
          taxable = lineTotal / (1 + totalRate / 100);
          tax = lineTotal - taxable;
        } else {
          taxable = lineTotal;
          tax = lineTotal * (totalRate / 100);
          totalExclusiveTax += tax;
        }

        // Group by rate for the summary breakout
        const key = String(rate);
        if (!rateGroups[key]) {
          rateGroups[key] = {
            name: taxRateInfo.name || `GST ${rate}%`,
            rate,
            taxable: 0,
            tax: 0
          };
        }
        rateGroups[key].taxable += taxable;
        rateGroups[key].tax += tax;
      }
    });

    return {
      totalExclusiveTax,
      taxSummaryEntries: Object.values(rateGroups)
    };
  }, [cart, itemQuantityOverrides, itemTotalOverrides, taxRatesMap, gstEnabled]);

  // Calculate subtotal with price and quantity overrides
  const cartSubtotal = cart.reduce((sum, item) => {
    const effectiveQty = getEffectiveQty(item);
    if (itemTotalOverrides[item.id] !== undefined) {
      return sum + itemTotalOverrides[item.id];
    }
    const baseValue = item.base_value || 1;
    const itemTotal = (effectiveQty / baseValue) * item.price;
    return sum + itemTotal;
  }, 0);

  const totalAdditionalCharges = additionalCharges
    .filter(charge => selectedCharges[charge.id])
    .reduce((sum, charge) => {
      const overrideAmount = chargeAmountOverrides[charge.id];
      if (overrideAmount !== undefined) {
        return sum + overrideAmount;
      }
      if (charge.charge_type === 'fixed') {
        return sum + charge.amount;
      } else if (charge.charge_type === 'per_unit') {
        const totalQuantity = getSmartTotalQuantity();
        return sum + (charge.amount * totalQuantity);
      } else if (charge.charge_type === 'percentage') {
        return sum + (cartSubtotal * charge.amount / 100);
      }
      return sum;
    }, 0);

  const subtotal = cartSubtotal + totalExclusiveTax + totalAdditionalCharges;
  const discountAmount = discountAmountFor(subtotal, discountType, discount);
  const total = subtotal - discountAmount;
  const totalPaymentAmount = Object.values(paymentAmounts).reduce((sum, amount) => sum + amount, 0);
  const remaining = total - totalPaymentAmount;

  // Money already received by QR stays recorded under the UPI tender, even if the dialog is closed and reopened.
  useEffect(() => {
    if (!open || !gatewayPaid || !receivedMatchesBill(gatewayPaid.amount, total)) return;
    const tender = pickGatewayTender(paymentTypes);
    if (!tender) return;
    setPaymentAmounts((prev) =>
      Object.keys(prev).length === 1 && prev[tender] === gatewayPaid.amount ? prev : { [tender]: gatewayPaid.amount });
  }, [open, gatewayPaid, total, paymentTypes, paymentAmounts]);

  // Quick cash tender (display only — does not change what is recorded)
  const [cashTendered, setCashTendered] = useState<number>(0);
  useEffect(() => { if (!open) setCashTendered(0); }, [open]);
  const cashDue = Object.entries(paymentAmounts).find(([k]) => k.toLowerCase() === 'cash')?.[1] || 0;
  const changeDue = cashTendered > 0 ? cashTendered - cashDue : 0;

  // Near-expiry "sell first" clearance suggestion (applies only if cashier taps it)
  const clearance = React.useMemo(() => {
    if (!nearExpiry) return null;
    const hits = cart.filter(c => c.quantity > 0 && nearExpiry[c.id] && nearExpiry[c.id].days >= 0)
      .map(c => ({ name: c.name, days: nearExpiry[c.id].days, pct: suggestedClearancePct(nearExpiry[c.id].days), line: (c.quantity / (c.base_value || 1)) * c.price }))
      .filter(h => h.pct > 0);
    if (!hits.length) return null;
    const amount = Math.round(hits.reduce((a, h) => a + h.line * h.pct / 100, 0));
    return { hits, amount };
  }, [nearExpiry, cart]);

  const handlePaymentAmountChange = (paymentType: string, amount: number) => {
    setPaymentAmounts(prev => ({ ...prev, [paymentType]: amount || 0 }));
  };

  const handleCompletePayment = (printAction: 'print' | 'no-print' = 'print') => {
    const totalQuantity = getSmartTotalQuantity();

    const selectedAdditionalCharges = additionalCharges
      .filter(charge => selectedCharges[charge.id])
      .map(charge => {
        const overrideAmount = chargeAmountOverrides[charge.id];
        const amount = overrideAmount !== undefined ? overrideAmount :
          charge.charge_type === 'fixed' ? charge.amount :
            charge.charge_type === 'per_unit' ? charge.amount * totalQuantity :
              cartSubtotal * charge.amount / 100;

        return { name: charge.name, amount, enabled: true };
      });

    const finalItems = cart.map(item => {
      const effectiveQty = getEffectiveQty(item);
      const baseValue = item.base_value || 1;
      let finalPrice = item.price;

      // If the total was overridden, we need to calculate what the unit price should be
      // so that (qty / base_value) * finalPrice = overriddenTotal
      if (itemTotalOverrides[item.id] !== undefined) {
        const overriddenTotal = itemTotalOverrides[item.id];
        if (effectiveQty > 0) {
          finalPrice = (overriddenTotal * baseValue) / effectiveQty;
        }
      }

      return {
        ...item,
        price: finalPrice,
        quantity: effectiveQty
      };
    });

    // Filter paymentAmounts to only include non-zero entries
    const filteredPaymentAmounts: Record<string, number> = {};
    Object.entries(paymentAmounts).forEach(([method, amount]) => {
      if (amount > 0) {
        filteredPaymentAmounts[method] = amount;
      }
    });

    // Determine payment method label:
    // - If more than one non-zero method selected -> "MULTIPLE" (breakdown printed separately)
    // - Otherwise use the single selected method
    const paidEntries = Object.entries(filteredPaymentAmounts);
    const primaryPaymentMethod = paidEntries.length > 1
      ? 'MULTIPLE'
      : (paidEntries[0]?.[0] || paymentTypes[0]?.payment_type || 'cash');

    if (filteredPaymentAmounts['Khata (Credit)'] > 0) {
      if (!customerMobile.trim() || !customerName.trim()) {
        toast({
          title: "Customer Required",
          description: "Khata (Credit) payments require a valid customer name and mobile number.",
          variant: "destructive"
        });
        return;
      }
    }

    // Strong validation for customer name and mobile
    if (customerMobile.trim().length > 0) {
      if (!customerName.trim()) {
        toast({
          title: "Name Required",
          description: "Please enter the customer's name for WhatsApp/CRM billing.",
          variant: "destructive"
        });
        return;
      }
      if (!isValidCustomerName(customerName)) {
        toast({
          title: "Invalid Name",
          description: "Please enter a valid real customer name (no repetitive/sequential patterns).",
          variant: "destructive"
        });
        return;
      }
      if (!isValidPhoneNumber(customerMobile)) {
        toast({
          title: "Invalid Mobile",
          description: "Please enter a valid 10-digit mobile number.",
          variant: "destructive"
        });
        return;
      }
    }

    // Staff discounts are capped at 20% of the bill (the server enforces the same rule);
    // only the shop owner can give a larger discount.
    if (profile?.role === 'user' && discountAmount > subtotal * STAFF_MAX_DISCOUNT_PCT / 100 + 0.01) {
      hapticWarning();
      toast({
        title: "Discount too high",
        description: `Staff can give up to ${STAFF_MAX_DISCOUNT_PCT}% off. Ask the owner for a bigger discount.`,
        variant: "destructive"
      });
      return;
    }

    // Haptic feedback — satisfying confirmation bump
    hapticSuccess();

    onCompletePayment({
      paymentMethod: primaryPaymentMethod,
      paymentAmounts: filteredPaymentAmounts,
      discount: discountAmount,
      discountType,
      additionalCharges: selectedAdditionalCharges,
      finalItems: finalItems,
      customerMobile: customerMobile.trim() || undefined,
      customerName: customerName.trim() || undefined,
      sendWhatsApp: whatsappShareMode === 'image' ? whatsappEnabled : (sendWhatsApp && customerMobile.trim().length > 0),
      customerGstin: customerGstin.trim() || undefined,
      orderType: showOrderType ? orderType : undefined,
      printAction
    });
  };

  const handleChargeToggle = (chargeId: string) => {
    setSelectedCharges(prev => ({ ...prev, [chargeId]: !prev[chargeId] }));
  };

  React.useEffect(() => {
    if (!open) {
      hasInitialized.current = false;
      setSelectedCharges({});
      setPaymentAmounts({});
      setDiscount(0);
      setDiscountType('flat');
      setItemTotalOverrides({});
      setChargeAmountOverrides({});
      setItemQuantityOverrides({});
      setShowDiscount(false);
      setCustomerMobile('');
      setCustomerName('');
      setSendWhatsApp(false);
      setSplitWays(1);
      setOrderType('dine_in');
    }
  }, [open]);

  // F5 / F6 / Double-F5 Keyboard Shortcut to Complete Payment & Print
  React.useEffect(() => {
    if (!open) return;

    const handleDialogKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5' || e.key === 'F6') {
        e.preventDefault();
        e.stopPropagation();
        if (remaining === 0) {
          handleCompletePayment('print');
        } else {
          toast({
            title: 'Payment Incomplete',
            description: `Remaining amount ₹${remaining.toFixed(2)}. Please assign payment before completing.`,
            variant: 'destructive'
          });
        }
      }
    };

    window.addEventListener('keydown', handleDialogKeyDown, true);
    return () => window.removeEventListener('keydown', handleDialogKeyDown, true);
  }, [open, remaining, handleCompletePayment]);

  React.useEffect(() => {
    if (open && paymentTypes.length > 0 && !hasInitialized.current) {
      hasInitialized.current = true;

      const defaultCharges: Record<string, boolean> = {};
      additionalCharges.forEach(charge => {
        if (charge.is_active) {
          defaultCharges[charge.id] = true;
        }
      });
      setSelectedCharges(defaultCharges);

      const defaultPayment = paymentTypes.find(p => p.is_default);
      if (defaultPayment && total > 0) {
        setPaymentAmounts({ [defaultPayment.payment_type]: total });
      }
    }
  }, [open, paymentTypes, additionalCharges, total]);

  React.useEffect(() => {
    if (open && hasInitialized.current) {
      const selectedPaymentType = Object.entries(paymentAmounts).find(([_, amount]) => amount > 0)?.[0];
      if (selectedPaymentType) {
        setPaymentAmounts({ [selectedPaymentType]: total });
      }
    }
  }, [total, open]);

  // Safety check: if paymentAmounts is empty or total paid is 0, auto-populate with default payment method
  React.useEffect(() => {
    if (open && paymentTypes.length > 0) {
      const totalPaid = Object.values(paymentAmounts).reduce((sum, amount) => sum + amount, 0);
      const hasPayments = Object.keys(paymentAmounts).length > 0;
      if (!hasPayments || totalPaid === 0) {
        const defaultPayment = paymentTypes.find(p => p.is_default) || paymentTypes[0];
        if (defaultPayment && total > 0) {
          setPaymentAmounts({ [defaultPayment.payment_type]: total });
        }
      }
    }
  }, [open, paymentTypes, total, paymentAmounts]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md h-[100dvh] sm:h-[95vh] flex flex-col p-0 gap-0 overflow-hidden border-2 border-primary/20 sm:rounded-lg rounded-none bg-background text-foreground">
        <DialogHeader className="p-2.5 pb-2 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground flex-shrink-0">
          <DialogTitle className="text-sm font-bold flex items-center gap-2">
            <span className="bg-white/20 p-1 rounded text-xs">💳</span>
            Complete Payment
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden p-2 flex flex-col gap-1.5">
          {/* Order Summary - Expanded to fill available space */}
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="font-bold text-sm flex items-center justify-between bg-muted/50 p-2 rounded-lg mb-1.5">
              <span>Order Summary ({cart.length} items)</span>
              <span className="text-primary font-bold text-base">₹{cartSubtotal.toFixed(2)}</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {cart.map((item, index) => {
                const effectiveQty = getEffectiveQty(item);
                const isTotalOverridden = itemTotalOverrides[item.id] !== undefined;
                const lineTotal = isTotalOverridden ? itemTotalOverrides[item.id] : (effectiveQty / (item.base_value || 1)) * item.price;


                // Pastel colors for cart items - cycling
                const colorClasses = [
                  "bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800",
                  "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800",
                  "bg-purple-50 border-purple-200 dark:bg-purple-900/20 dark:border-purple-800",
                  "bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800",
                  "bg-pink-50 border-pink-200 dark:bg-pink-900/20 dark:border-pink-800"
                ];
                const colorClass = colorClasses[index % colorClasses.length];

                return (
                  <div key={item.id} className={`flex items-center justify-between p-1.5 rounded-lg gap-1 border ${colorClass}`}>
                    <div className="flex-1 min-w-0 mr-1">
                      <div className="font-semibold truncate text-sm">{index + 1}.{item.name}</div>
                      <div className="text-xs text-muted-foreground">
                        ₹{item.price}/{item.base_value || 1}{getShortUnit(item.unit)}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuantityChange(item.id, -1)}
                        className="h-6 w-6 p-0 rounded-full bg-[hsl(var(--btn-decrement))] text-white border-0 hover:opacity-80"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <Input
                        type="number"
                        value={effectiveQty}
                        onChange={(e) => {
                          const newQty = Number(e.target.value) || 0;
                          if (item.unlimited_stock === false && item.stock_quantity !== undefined) {
                            const sellUnit = item.selling_unit || item.unit;
                            const invUnit = item.inventory_unit;
                            const targetInInvUnit = convertToInventoryUnit(newQty, sellUnit, invUnit);
                            if (targetInInvUnit > item.stock_quantity) {
                              toast({
                                title: "🚫 Stock Limit Exceeded",
                                description: `Cannot add more of ${item.name}. Only ${formatStoredQuantity(item.stock_quantity, invUnit || item.unit)} available in stock.`,
                                variant: "destructive"
                              });
                              const conversionFactor = convertToInventoryUnit(1, sellUnit, invUnit);
                              const maxSellingQty = conversionFactor > 0 ? item.stock_quantity / conversionFactor : item.stock_quantity;
                              setItemQuantityOverrides(prev => ({ ...prev, [item.id]: maxSellingQty }));
                              return;
                            }
                          }
                          setItemQuantityOverrides(prev => ({ ...prev, [item.id]: newQty }));
                        }}
                        className="h-7 w-12 text-xs text-center p-0 border-primary/30 rounded font-bold bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100"
                        min="0"
                        step={isWeightOrVolumeUnit(item.unit) ? "0.001" : "1"}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleQuantityChange(item.id, 1)}
                        className="h-6 w-6 p-0 rounded-full bg-[hsl(var(--btn-increment))] text-white border-0 hover:opacity-80"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      <span className="text-xs text-muted-foreground mx-0.5">×</span>
                      <Input
                        type="number"
                        value={itemTotalOverrides[item.id] !== undefined ? itemTotalOverrides[item.id] : (effectiveQty / (item.base_value || 1)) * item.price}
                        onChange={(e) => {
                          const newTotal = Number(e.target.value) || 0;
                          setItemTotalOverrides(prev => ({ ...prev, [item.id]: newTotal }));
                        }}
                        className="h-7 w-16 text-xs text-center p-0 border-orange-400 bg-orange-50 dark:bg-orange-950/20 text-slate-900 dark:text-slate-100 rounded font-bold"
                        min="0"
                        step="1"
                        title="Edit total price"
                      />
                      <Button size="sm" variant="ghost" onClick={() => onRemoveItem(item.id)} className="h-6 w-6 p-0 text-destructive hover:bg-red-50">
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Additional Charges - Compact */}
          {additionalCharges.length > 0 && (
            <div className="bg-gradient-to-r from-purple-50 to-blue-50 dark:from-purple-950/20 dark:to-blue-950/20 rounded-lg p-1.5 flex-shrink-0">
              <h3 className="font-semibold text-xs mb-1 text-primary">Additional Charges</h3>
              <div className="space-y-0.5">
                {additionalCharges.map((charge) => {
                  const isSelected = selectedCharges[charge.id];
                  const totalQuantity = getSmartTotalQuantity();
                  const baseAmount = charge.charge_type === 'fixed' ? charge.amount :
                    charge.charge_type === 'per_unit' ? charge.amount * totalQuantity :
                      cartSubtotal * charge.amount / 100;
                  const displayAmount = chargeAmountOverrides[charge.id] !== undefined ? chargeAmountOverrides[charge.id] : baseAmount;

                  return (
                    <div
                      key={charge.id}
                      className="flex items-center gap-1.5 p-1 rounded bg-white/50 dark:bg-gray-800/50 cursor-pointer hover:bg-white/80 dark:hover:bg-gray-800/80 transition-colors"
                      onClick={() => handleChargeToggle(charge.id)}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => handleChargeToggle(charge.id)}
                        className="h-3.5 w-3.5 rounded-sm data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                      <span className={`text-xs font-medium flex-1 truncate ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}>
                        {charge.name}
                        {charge.charge_type === 'per_unit' && <span className="text-[10px] ml-0.5">(₹{charge.amount}/{charge.unit})</span>}
                        {charge.charge_type === 'percentage' && <span className="text-[10px] ml-0.5">({charge.amount}%)</span>}
                      </span>
                      <Input
                        type="number"
                        value={displayAmount}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          const newAmount = Number(e.target.value) || 0;
                          setChargeAmountOverrides(prev => ({ ...prev, [charge.id]: newAmount }));
                        }}
                        className="h-6 w-14 text-xs text-center p-0 border-cyan-400 bg-cyan-50 dark:bg-cyan-950/20 text-slate-900 dark:text-slate-100 rounded font-bold"
                        min="0"
                        step="1"
                        disabled={!isSelected}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* One-tap discount chips */}
          <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap">
            {DISCOUNT_PRESETS.map(p => {
              const active = discountType === p.type && discount === p.value;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => { setDiscountType(p.type); setDiscount(active ? 0 : p.value); }}
                  className={`px-3 h-8 rounded-full text-xs font-semibold border transition-colors ${active ? 'bg-primary text-primary-foreground border-primary' : 'bg-card border-border text-foreground hover:bg-muted'}`}
                >
                  {p.label} off
                </button>
              );
            })}
            {discount > 0 && (
              <button type="button" onClick={() => setDiscount(0)} className="px-3 h-8 rounded-full text-xs font-medium text-muted-foreground hover:bg-muted">Clear</button>
            )}
          </div>
          {/* Discount - Collapsible, compact */}
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/20 rounded-lg flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowDiscount(!showDiscount)}
              className="w-full p-1.5 flex items-center justify-between text-left hover:bg-green-100/50 dark:hover:bg-green-900/30 rounded-lg transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <Percent className="w-3.5 h-3.5 text-green-600" />
                <span className="font-semibold text-xs text-green-700 dark:text-green-400">
                  Discount {discountAmount > 0 && <span className="text-green-600">(−₹{discountAmount.toFixed(2)})</span>}
                </span>
              </div>
              {showDiscount ? <ChevronUp className="w-3.5 h-3.5 text-green-600" /> : <ChevronDown className="w-3.5 h-3.5 text-green-600" />}
            </button>
            {showDiscount && (
              <div className="px-1.5 pb-1.5">
                <div className="flex items-center gap-1">
                  <Select value={discountType} onValueChange={(value: 'flat' | 'percentage') => setDiscountType(value)}>
                    <SelectTrigger className="w-14 h-7 text-xs bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="flat">₹</SelectItem>
                      <SelectItem value="percentage">%</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    type="number"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value) || 0)}
                    className="flex-1 h-7 text-xs bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100"
                    placeholder="0"
                    min="0"
                    step={discountType === 'percentage' ? '1' : '0.01'}
                    max={discountType === 'percentage' ? '100' : undefined}
                  />
                </div>


              </div>
            )}
          </div>

          {/* Customer Details & WhatsApp Share */}
          {(whatsappEnabled || paymentAmounts['Khata (Credit)'] > 0) && (
            <div className={cn("rounded-lg p-2 flex-shrink-0", whatsappEnabled ? "bg-gradient-to-r from-green-50 to-teal-50 dark:from-green-950/20 dark:to-teal-950/20" : "bg-muted/30 border border-muted-foreground/20")}>
              <div className="flex items-center gap-2 mb-1.5">
                {whatsappEnabled ? (
                  <>
                    <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#25D366] flex-shrink-0" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" /></svg>
                    <span className="font-semibold text-xs text-green-700 dark:text-green-400 flex-1">
                      {whatsappShareMode === 'image' ? 'Share Bill Image via WhatsApp' : 'Send Bill via WhatsApp'}
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-xs text-muted-foreground flex-1">Customer Details</span>
                )}
              </div>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer Name"
                      className="h-8 text-xs bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100"
                    />
                    {customerName && !isValidCustomerName(customerName) && (
                      <p className="text-[9px] text-red-500 mt-0.5 leading-tight">Enter valid real name (no fake patterns)</p>
                    )}
                  </div>
                  <div>
                    <Input
                      type="tel"
                      value={customerMobile}
                      onChange={(e) => { setCustomerMobile(e.target.value); setSendWhatsApp(true); }}
                      placeholder="Mobile (e.g. 9876543210)"
                      className="h-8 text-xs bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100"
                    />
                    {customerMobile && !isValidPhoneNumber(customerMobile) && (
                      <p className="text-[9px] text-red-500 mt-0.5 leading-tight">Enter valid 10-digit number</p>
                    )}
                  </div>
                </div>
                <CustomerQuickLookup
                  phone={customerMobile}
                  khataThisBill={paymentAmounts['Khata (Credit)'] || 0}
                  onFoundName={(n) => setCustomerName(prev => prev.trim() ? prev : n)}
                />
                {whatsappShareMode === 'text' ? (
                  <p className="text-[10px] text-muted-foreground">Text bill will be sent after payment</p>
                ) : (
                  <p className="text-[10px] text-muted-foreground">Bill image will open share dialog after payment</p>
                )}
              </div>
            </div>
          )}

          {/* Customer GSTIN for B2B bills - Only if GST enabled */}
          {gstEnabled && (
            <div className="flex-shrink-0">
              <div className="flex items-center gap-2">
                <Input
                  value={customerGstin}
                  onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())}
                  placeholder="Customer GSTIN (for B2B bills)"
                  className="flex-1 h-8 text-xs font-mono bg-white dark:bg-gray-800 text-slate-900 dark:text-slate-100"
                  maxLength={15}
                />
              </div>
              {customerGstin && customerGstin.length > 0 && customerGstin.length !== 15 && (
                <p className="text-[10px] text-amber-500 mt-0.5">GSTIN must be 15 characters</p>
              )}
            </div>
          )}


        </div>

        <div className="border-t border-primary/10 bg-muted/40 p-3 pb-3.5 flex-shrink-0 space-y-3">
          {showOrderType && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOrderType('dine_in')}
                className={cn(
                  "flex-1 h-11 sm:h-12 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs sm:text-sm transition-all active:scale-[0.98]",
                  orderType === 'dine_in'
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                )}
              >
                🍽️ Dine In
              </button>
              <button
                type="button"
                onClick={() => setOrderType('parcel')}
                className={cn(
                  "flex-1 h-11 sm:h-12 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs sm:text-sm transition-all active:scale-[0.98]",
                  orderType === 'parcel'
                    ? "bg-primary text-primary-foreground border-primary shadow-sm"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                )}
              >
                📦 Parcel
              </button>
            </div>
          )}

          {/* Dutch Pay / Split Calculator */}
          <div className="flex items-center justify-between bg-white dark:bg-zinc-950 p-2 rounded-xl border border-input shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">SPLIT BILL:</span>
              <button 
                onClick={() => setSplitWays(w => Math.max(1, w - 1))}
                className="w-6 h-6 flex items-center justify-center rounded bg-muted hover:bg-muted/80 text-foreground font-bold"
              >
                -
              </button>
              <span className="text-sm font-bold w-4 text-center">{splitWays}</span>
              <button 
                onClick={() => setSplitWays(w => w + 1)}
                className="w-6 h-6 flex items-center justify-center rounded bg-muted hover:bg-muted/80 text-foreground font-bold"
              >
                +
              </button>
            </div>
            {splitWays > 1 && (
              <div className="text-xs font-bold bg-primary/10 text-primary px-2 py-1 rounded-lg">
                ₹{(total / splitWays).toFixed(2)} / person
              </div>
            )}
          </div>

          {clearance && (
            <div className="mb-2 rounded-xl border border-warning/40 bg-warning/10 p-2 text-xs">
              <div className="font-semibold text-foreground">⚡ Sell-first items in this bill</div>
              <div className="text-muted-foreground">{clearance.hits.map(h => `${h.name} (${h.days === 0 ? 'today' : h.days + 'd'}, ${h.pct}%)`).join(', ')}</div>
              <Button type="button" size="sm" variant="outline" className="mt-1.5 h-7 text-xs" onClick={() => { setDiscountType('flat'); setDiscount(clearance.amount); }}>
                Apply clearance discount ₹{clearance.amount}
              </Button>
            </div>
          )}
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(paymentTypes.length + 1, 4)}, minmax(0, 1fr))` }}>
            {paymentTypes.map((payment) => (
              <div key={payment.id} className="flex flex-col items-center">
                <Button 
                  variant={paymentAmounts[payment.payment_type] > 0 ? "default" : "outline"} 
                  size="sm" 
                  onClick={() => setPaymentAmounts({ [payment.payment_type]: total })} 
                  className="capitalize text-xs h-11 sm:h-12 w-full font-bold mb-1 rounded-xl transition-all"
                >
                  {payment.payment_type}
                </Button>
                <Input 
                  type="number" 
                  value={paymentAmounts[payment.payment_type] || 0} 
                  onChange={(e) => handlePaymentAmountChange(payment.payment_type, Number(e.target.value))} 
                  className="h-10 text-sm text-center font-bold w-full rounded-xl bg-white dark:bg-zinc-950 border border-input" 
                  min="0" 
                  step="0.01" 
                />
              </div>
            ))}
            {/* Khata Payment Type */}
            {khataEnabled && (
              <div className="flex flex-col items-center">
                <Button 
                  variant={paymentAmounts['Khata (Credit)'] > 0 ? "default" : "outline"} 
                  size="sm" 
                  onClick={() => setPaymentAmounts({ 'Khata (Credit)': total })} 
                  className={cn(
                    "capitalize text-xs h-11 sm:h-12 w-full font-bold mb-1 rounded-xl transition-all",
                    !(paymentAmounts['Khata (Credit)'] > 0) && "border-dashed border-primary text-primary hover:text-primary-foreground hover:bg-primary"
                  )}
                >
                  Khata (Credit)
                </Button>
                <Input 
                  type="number" 
                  value={paymentAmounts['Khata (Credit)'] || 0} 
                  onChange={(e) => handlePaymentAmountChange('Khata (Credit)', Number(e.target.value))} 
                  className="h-10 text-sm text-center font-bold w-full rounded-xl bg-white dark:bg-zinc-950 border border-input" 
                  min="0" 
                  step="0.01" 
                />
              </div>
            )}
          </div>
          {remaining !== 0 && <div className="text-right text-xs font-bold text-destructive">Remaining: ₹{remaining.toFixed(2)}</div>}

          {gateway.walkin && total >= 1 && (
            gatewayPaid ? (
              receivedMatchesBill(gatewayPaid.amount, total) ? (
                <div className="mt-2 rounded-xl border border-success/40 bg-success/10 p-2 text-xs font-semibold text-success">
                  ✓ ₹{gatewayPaid.amount.toFixed(2)} received by QR — complete the bill.
                </div>
              ) : (
                <div className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 p-2 text-xs font-semibold text-destructive">
                  ₹{gatewayPaid.amount.toFixed(2)} was already received by QR, but this bill is now ₹{total.toFixed(2)}. Settle the difference before completing.
                </div>
              )
            ) : (
              <Button type="button" variant="outline" className="mt-2 h-11 w-full rounded-xl font-bold" onClick={() => setGatewayOpen(true)}>
                Show auto-confirm QR · ₹{total.toFixed(2)}
              </Button>
            )
          )}
          <GatewayCollectDialog
            open={gatewayOpen}
            onOpenChange={setGatewayOpen}
            amount={total}
            label="Bill payment"
            branchId={operatingBranchId}
            lines={cart.map((item) => {
              const qty = getEffectiveQty(item);
              const total = itemTotalOverrides[item.id] !== undefined ? itemTotalOverrides[item.id] : (qty / (item.base_value || 1)) * item.price;
              return { id: UUID_RE.test(String(item.id)) ? String(item.id) : null, quantity: qty, total: Math.max(0, Math.round(total * 100) / 100) };
            }).filter((l) => l.quantity > 0)}
            chargeIds={additionalCharges.filter((c) => selectedCharges[c.id] && UUID_RE.test(String(c.id))).map((c) => String(c.id))}
            onPaid={(info) => {
              setGatewayPaid(info);
              const tender = pickGatewayTender(paymentTypes);
              if (tender) setPaymentAmounts({ [tender]: info.amount });
              hapticSuccess();
              toast({
                title: `₹${info.amount.toFixed(2)} received`,
                description: tender ? `Recorded as ${tender}. Complete the bill.` : 'Choose the payment type for this bill, then complete it.',
              });
            }}
          />

          {cashDue > 0 && (
            <div className="mt-2 rounded-xl border border-border p-2 space-y-1.5">
              <div className="text-xs text-muted-foreground font-medium">Quick Tender</div>
              <div className="flex flex-wrap gap-1.5">
                {tenderSuggestions(cashDue).map((v, i) => ({ label: i === 0 ? `Exact ₹${v}` : `₹${v}`, value: v })).map(chip => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setCashTendered(chip.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      cashTendered === chip.value
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-card border-border text-foreground hover:bg-muted'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              {cashTendered > 0 && (
                <div className={`text-center py-2 rounded-lg font-bold text-lg ${
                  changeDue > 0 ? 'bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground'
                }`}>
                  {changeDue > 0 ? `Change to return: ₹${changeDue.toFixed(2)}` : 'Exact amount ✓'}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Summary - Fixed at bottom */}
        <div className="border-t-2 border-primary/20 p-2.5 bg-gradient-to-r from-gray-50 to-slate-50 dark:from-gray-900 dark:to-slate-900 flex-shrink-0">
          <div className="space-y-0.5 text-xs">
            <div className="flex justify-between font-medium">
              <span>Subtotal:</span>
              <span>₹{cartSubtotal.toFixed(2)}</span>
            </div>
            {totalExclusiveTax > 0 && (
              <div className="flex justify-between text-amber-600">
                <span>Tax (Exclusive):</span>
                <span>+₹{totalExclusiveTax.toFixed(2)}</span>
              </div>
            )}
            {additionalCharges.filter(charge => selectedCharges[charge.id]).map((charge) => {
              const totalQuantity = getSmartTotalQuantity();
              const displayAmount = chargeAmountOverrides[charge.id] !== undefined ? chargeAmountOverrides[charge.id] :
                charge.charge_type === 'fixed' ? charge.amount :
                  charge.charge_type === 'per_unit' ? charge.amount * totalQuantity :
                    cartSubtotal * charge.amount / 100;
              return (
                <div key={charge.id} className="flex justify-between text-primary">
                  <span>{charge.name}:</span>
                  <span>+₹{displayAmount.toFixed(2)}</span>
                </div>
              );
            })}
            {discountAmount > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Discount:</span>
                <span>-₹{discountAmount.toFixed(2)}</span>
              </div>
            )}
            {gstEnabled && taxSummaryEntries.length > 0 && (
              <div className="mt-1 pt-1 border-t border-dashed border-slate-300 dark:border-slate-700 space-y-0.5 text-[10px] text-muted-foreground">
                <div className="font-semibold text-slate-500">Tax Breakdown:</div>
                {taxSummaryEntries.map((entry) => (
                  <div key={entry.rate} className="flex justify-between pl-2">
                    <span>{entry.name} (Taxable ₹{entry.taxable.toFixed(2)}):</span>
                    <span>₹{entry.tax.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="flex justify-between font-bold text-base pt-1.5 mt-1.5 border-t border-primary/20">
            <span>Total:</span>
            <span className="text-primary text-lg">₹{total.toFixed(2)}</span>
          </div>

          <div className="flex gap-2 pt-2">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 h-10 text-sm font-semibold">
              Cancel
            </Button>
            {autoPrintEnabled ? (
              <>
                <Button
                  onClick={() => handleCompletePayment('no-print')}
                  disabled={remaining !== 0}
                  variant="secondary"
                  className="flex-1 h-10 text-xs sm:text-sm font-semibold shadow-sm border border-zinc-200 dark:border-zinc-800"
                >
                  Complete
                </Button>
                <Button
                  onClick={() => handleCompletePayment('print')}
                  disabled={remaining !== 0}
                  className="flex-[1.3] h-10 text-xs sm:text-sm font-semibold bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg flex items-center justify-center gap-1.5"
                >
                  <span>Complete & Print</span>
                  <span className="text-[10px] font-mono font-bold bg-white/25 dark:bg-black/25 px-1.5 py-0.5 rounded border border-white/30">F5</span>
                </Button>
              </>
            ) : (
              <Button
                onClick={() => handleCompletePayment('no-print')}
                disabled={remaining !== 0}
                className="flex-1 h-10 text-sm font-semibold bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-lg"
              >
                Complete Payment
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};





