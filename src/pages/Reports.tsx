import RecipeCostReport from '@/components/RecipeCostReport';
import { canMutateHistoricalBill, fetchArchivedBills, mergeBills } from '@/utils/archivedBills';
import MenuEngineeringMatrix from '@/components/MenuEngineeringMatrix';
import { getStoredFooterMessage, getStoredBillFont, getStoredBillFontScale } from '@/utils/billFontUtils';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import RemoteOrderStatusBoard from '@/components/reports/RemoteOrderStatusBoard';
import WaiterPerformance from '@/components/reports/WaiterPerformance';
import CashRegisterLive from '@/components/reports/CashRegisterLive';
import { summarizeCashierHandovers, floatCarryOverGaps, providerConfirmedByShift } from '@/utils/cashierHandover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { toast } from '@/hooks/use-toast';
import { CalendarDays, TrendingUp, TrendingDown, DollarSign, Package, Receipt, CreditCard, BarChart3, Edit, Trash2, Eye, Download, FileSpreadsheet, FileCode, Printer, Search, MessageCircle, Phone, Image as ImageIcon, FileText, Loader2, Send } from 'lucide-react';
import { FacebookIcon, InstagramIcon, WhatsAppIcon } from '@/components/SocialIcons';
import { format, subDays, startOfMonth } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { exportAllReportsToExcel, exportAllReportsToPDF } from '@/utils/exportUtils';
import { exportSalesToTallyXML } from '@/utils/tallyExport';
import { cachedFetch, CACHE_KEYS, invalidateRelatedData } from '@/utils/cacheUtils';
import { printReceipt } from '@/utils/bluetoothPrinter';
import { printBrowserReceipt } from '@/utils/browserPrinter';
import { offlineManager } from '@/utils/offlineManager';
import { formatQuantityWithUnit, getShortUnit, calculateSmartQtyCount, convertToInventoryUnit, toStoredQuantity2 } from '@/utils/timeUtils';
import { formatBillMessage, shareViaWhatsApp, isValidPhoneNumber } from '@/utils/whatsappBillShare';
import { shareBillImageViaWhatsApp, type BillImageData } from '@/utils/billImageGenerator';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';
import { useBranchScopedQuery } from '@/hooks/useBranchScopedQuery';
import { useRealTimeUpdates } from '@/hooks/useRealTimeUpdates';

// Shift tab types
interface ShiftRecon {
  id: string;
  opened_at: string;
  closed_at: string;
  opening_cash: number;
  cash_sales: number;
  expected_cash: number;
  actual_cash: number;
  variance: number;
  total_sales: number;
  total_bills: number;
  payment_breakdown: Record<string, number> | null;
  notes: string | null;
  shift_name?: string;
  safe_drop?: number;
  handover_float?: number;
  handover_staff?: string;
  closed_by?: string;
  branch_id?: string | null;
  shift_id?: string | null;
  mid_shift_safe_drops?: number;
  float_accepted_by?: string | null;
  float_accepted_at?: string | null;
  float_accepted_amount?: number | null;
}

interface SafeDropRow { id: string; shift_id: string; amount: number; taken_by: string; note: string | null; created_at: string; recorded_by: string | null }

import { PinLockGuard } from '@/components/PinLockGuard';
import { ZReportDialog } from '@/components/ZReportDialog';

interface Bill {
  id: string;
  bill_no: string;
  total_amount: number;
  discount: number;
  payment_mode: string;
  date: string;
  created_at: string;
  is_deleted: boolean;
  is_archived?: boolean;
  payment_details?: Record<string, number>;
  additional_charges?: Array<{ name: string; amount: number }>;
  bill_items: BillItem[];
  table_no?: string;
  tax_summary?: any;
  total_tax?: number;
  channel?: string;
  branch_id?: string | null;
  provider_id?: string | null;
  created_by?: string;
}

interface BillItem {
  id: string;
  quantity: number;
  price: number;
  total: number;
  item_id: string;
  item_name_override?: string;
  items: {
    name: string;
    category: string;
    is_active?: boolean;
    unit?: string;
    purchase_rate?: number;
    base_value?: number;
  };
}

interface Expense {
  id: string;
  amount: number;
  category: string;
  date: string;
}

interface ItemReport {
  item_name: string;
  category: string;
  total_quantity: number;
  total_revenue: number;
  unit?: string;
}

// Staff row component that resolves name from UUID
const StaffRow: React.FC<{
  staff: { id: string; name: string; revenue: number; bills: number; items: number };
  idx: number;
  totalRevenue: number;
  adminId: string | null;
}> = ({ staff, idx, totalRevenue, adminId }) => {
  const [staffName, setStaffName] = React.useState<string>('');

  React.useEffect(() => {
    if (staff.id === 'unknown') { setStaffName('Unknown'); return; }
    // created_by is auth.users UUID, profiles.user_id links to it
    supabase
      .from('profiles')
      .select('name')
      .eq('user_id', staff.id)
      .maybeSingle()
      .then(({ data }) => {
        setStaffName(data?.name || staff.id.slice(0, 8));
      });
  }, [staff.id]);

  const share = totalRevenue > 0 ? (staff.revenue / totalRevenue * 100) : 0;

  return (
    <tr className={`border-b hover:bg-muted/30 ${idx === 0 ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}`}>
      <td className="px-3 py-2 text-muted-foreground">{idx + 1}</td>
      <td className="px-3 py-2 font-medium flex items-center gap-1.5">
        <span className="w-6 h-6 rounded-full bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center text-[10px] text-primary-foreground font-bold">
          {(staffName || '?')[0]?.toUpperCase()}
        </span>
        {staffName || '...'}
        {idx === 0 && <Badge className="bg-amber-500 text-white text-[8px] px-1 py-0 h-3.5">Top</Badge>}
      </td>
      <td className="px-3 py-2 text-right">{staff.bills}</td>
      <td className="px-3 py-2 text-right text-muted-foreground">{staff.items}</td>
      <td className="num-tabular px-3 py-2 text-right font-semibold text-primary">₹{staff.revenue.toFixed(0)}</td>
      <td className="num-tabular px-3 py-2 text-right">₹{(staff.revenue / staff.bills).toFixed(0)}</td>
      <td className="px-3 py-2 text-right">
        <div className="flex items-center justify-end gap-1.5">
          <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
            <div className="h-full bg-primary rounded-full" style={{ width: `${share}%` }} />
          </div>
          <span className="text-[10px] text-muted-foreground w-8 text-right">{share.toFixed(0)}%</span>
        </div>
      </td>
    </tr>
  );
};


// ─── Shifts Tab Component ──────────────────────────────────────────────────
function ShiftsTabContent({ adminId, operatingBranchId }: { adminId: string | undefined; operatingBranchId: string | null | undefined }) {
  const [recons, setRecons] = React.useState<ShiftRecon[]>([]);
  const [loadingShifts, setLoadingShifts] = React.useState(false);
  const today = format(new Date(), 'yyyy-MM-dd');
  const [rangePreset, setRangePreset] = React.useState<'today' | 'yesterday' | '7d' | 'month' | 'custom'>('today');
  const [rangeStart, setRangeStart] = React.useState(today);
  const [rangeEnd, setRangeEnd] = React.useState(today);

  const applyPreset = React.useCallback((preset: 'today' | 'yesterday' | '7d' | 'month' | 'custom') => {
    setRangePreset(preset);
    const now = new Date();
    if (preset === 'today') { setRangeStart(today); setRangeEnd(today); }
    else if (preset === 'yesterday') { const y = format(subDays(now, 1), 'yyyy-MM-dd'); setRangeStart(y); setRangeEnd(y); }
    else if (preset === '7d') { setRangeStart(format(subDays(now, 6), 'yyyy-MM-dd')); setRangeEnd(today); }
    else if (preset === 'month') { setRangeStart(format(startOfMonth(now), 'yyyy-MM-dd')); setRangeEnd(today); }
  }, [today]);

  React.useEffect(() => {
    if (!adminId) return;
    const fetchShifts = async () => {
      setLoadingShifts(true);
      try {
        const start = new Date(rangeStart + 'T00:00:00').toISOString();
        const end = new Date(rangeEnd + 'T23:59:59').toISOString();
        let query = supabase
          .from('shift_reconciliations')
          .select('*')
          .eq('admin_id', adminId)
          .gte('opened_at', start)
          .lte('opened_at', end)
          .order('opened_at', { ascending: false });
        if (operatingBranchId) query = (query as any).eq('branch_id', operatingBranchId);
        const { data } = await query;
        const rows = (data || []) as ShiftRecon[];
        setRecons(rows);
        // Itemised mid-shift safe drops for these shifts
        const shiftIds = rows.map(r => r.shift_id).filter(Boolean) as string[];
        if (shiftIds.length) {
          const { data: dropRows } = await (supabase as any)
            .from('shift_safe_drops')
            .select('id, shift_id, amount, taken_by, note, created_at, recorded_by')
            .in('shift_id', shiftIds)
            .order('created_at', { ascending: true });
          setSafeDrops((dropRows || []) as SafeDropRow[]);
        } else {
          setSafeDrops([]);
        }
        // Payments the payment provider itself confirmed in this period
        let payQuery = (supabase as any)
          .from('payment_transactions')
          .select('amount, paid_at, branch_id')
          .eq('admin_id', adminId)
          .eq('purpose', 'order')
          .eq('status', 'paid')
          .gte('paid_at', start);
        if (operatingBranchId) payQuery = payQuery.eq('branch_id', operatingBranchId);
        const { data: payRows } = await payQuery;
        setProviderPayments(payRows || []);
      } catch { /* silent */ } finally { setLoadingShifts(false); }
    };
    fetchShifts();
  }, [adminId, operatingBranchId, rangeStart, rangeEnd]);

  // Cashier names for the handover view (same-shop staff only, by access rules).
  const [cashierNames, setCashierNames] = React.useState<Record<string, string>>({});
  const [safeDrops, setSafeDrops] = React.useState<SafeDropRow[]>([]);
  const [providerPayments, setProviderPayments] = React.useState<any[]>([]);
  const cashierIdsKey = React.useMemo(
    () => [...new Set([
      ...recons.flatMap(r => [r.closed_by, r.float_accepted_by]),
      ...safeDrops.map(d => d.recorded_by),
    ].filter(Boolean) as string[])].sort().join(','),
    [recons, safeDrops],
  );
  React.useEffect(() => {
    if (!cashierIdsKey) { setCashierNames({}); return; }
    let cancelled = false;
    supabase.from('profiles').select('id, name').in('id', cashierIdsKey.split(',')).then(({ data }) => {
      if (cancelled) return;
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => { if (p.name) map[p.id] = p.name; });
      setCashierNames(map);
    });
    return () => { cancelled = true; };
  }, [cashierIdsKey]);

  const cashierSummary = React.useMemo(() => summarizeCashierHandovers(recons, cashierNames), [recons, cashierNames]);
  const floatGaps = React.useMemo(() => floatCarryOverGaps(recons), [recons]);
  const floatGapByShift = React.useMemo(() => new Map(floatGaps.map(g => [g.shiftId, g])), [floatGaps]);
  const totalSafeDrop = recons.reduce((s, r) => s + (Number(r.safe_drop) || 0) + (Number(r.mid_shift_safe_drops) || 0), 0);
  const dropsByShift = React.useMemo(() => {
    const map = new Map<string, SafeDropRow[]>();
    safeDrops.forEach(d => map.set(d.shift_id, [...(map.get(d.shift_id) || []), d]));
    return map;
  }, [safeDrops]);
  const providerByShift = React.useMemo(() => providerConfirmedByShift(recons, providerPayments), [recons, providerPayments]);
  const hasProviderPayments = Object.keys(providerByShift).length > 0;
  const recordedUpi = (r: ShiftRecon) => Number((r.payment_breakdown || {})['upi'] || 0);
  const dropsText = (r: ShiftRecon) => (dropsByShift.get(r.shift_id || '') || [])
    .map(d => `${format(new Date(d.created_at), 'HH:mm')} Rs ${d.amount} taken by ${d.taken_by}`).join(' | ');
  const latestFloat = recons.length ? Number(recons[0].handover_float) || 0 : 0;
  const cashierOf = (r: ShiftRecon) => (r.closed_by && cashierNames[r.closed_by]) || '—';

  const totalCashSettled = recons.reduce((s, r) => s + (r.actual_cash || 0), 0);
  const totalDigital = recons.reduce((s, r) => {
    const pb = r.payment_breakdown || {};
    return s + (Number(pb['upi'] || 0) + Number(pb['card'] || 0));
  }, 0);
  const netVariance = recons.reduce((s, r) => s + (r.variance || 0), 0);

  const exportCSV = () => {
    const headers = ['Date', 'Shift Name', 'Cashier', 'Duration (min)', 'Opening Cash', 'Cash Sales', 'Expected Cash', 'Actual Cash', 'Variance', 'Total Sales', 'Bills', 'Safe Drop', 'Handover Float', 'Handover To', 'Notes', 'Mid-shift Safe Drops', 'Mid-shift Drop Details', 'Float Confirmed By', 'Float Confirmed At', 'Float Confirmed Amount', 'UPI Recorded', 'UPI Confirmed By Provider'];
    const rows = recons.map(r => {
      const dur = r.closed_at && r.opened_at ? Math.round((new Date(r.closed_at).getTime() - new Date(r.opened_at).getTime()) / 60000) : '';
      return [
        format(new Date(r.opened_at), 'dd-MM-yyyy HH:mm'),
        r.shift_name || 'General Shift',
        (r.closed_by && cashierNames[r.closed_by]) || '',
        dur,
        r.opening_cash,
        r.cash_sales,
        r.expected_cash,
        r.actual_cash,
        r.variance,
        r.total_sales,
        r.total_bills,
        r.safe_drop ?? '',
        r.handover_float ?? '',
        r.handover_staff || '',
        r.notes || '',
        r.mid_shift_safe_drops ?? 0,
        dropsText(r),
        (r.float_accepted_by && cashierNames[r.float_accepted_by]) || '',
        r.float_accepted_at ? format(new Date(r.float_accepted_at), 'dd-MM-yyyy HH:mm') : '',
        r.float_accepted_amount ?? '',
        recordedUpi(r),
        providerByShift[r.id] ?? 0,
      ].map(v => {
        // Neutralise spreadsheet formulas in free-text cells (shift name, staff, notes)
        let s = String(v ?? '');
        if (typeof v !== 'number' && !/^-?\d+(\.\d+)?$/.test(s) && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
      }).join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `shifts_${rangeStart}_${rangeEnd}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const presets: { key: 'today' | 'yesterday' | '7d' | 'month' | 'custom'; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'yesterday', label: 'Yesterday' },
    { key: '7d', label: 'Last 7 Days' },
    { key: 'month', label: 'This Month' },
    { key: 'custom', label: 'Custom' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {presets.map(p => (
          <button
            key={p.key}
            type="button"
            onClick={() => applyPreset(p.key)}
            className={cn("px-3 py-1.5 rounded-full text-xs font-semibold border transition-all",
              rangePreset === p.key ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground hover:border-primary/60"
            )}
          >{p.label}</button>
        ))}
        {rangePreset === 'custom' && (
          <>
            <Input type="date" value={rangeStart} onChange={e => setRangeStart(e.target.value)} className="h-8 w-36 text-xs" />
            <span className="text-xs text-muted-foreground">to</span>
            <Input type="date" value={rangeEnd} onChange={e => setRangeEnd(e.target.value)} className="h-8 w-36 text-xs" />
          </>
        )}
        <button
          type="button"
          onClick={exportCSV}
          className="ml-auto flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-border rounded-lg hover:bg-muted transition-all"
        >
          <Download className="w-3.5 h-3.5" /> Export CSV
        </button>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Total Shifts</p><p className="text-2xl font-bold">{recons.length}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Cash Settled</p><p className="text-2xl font-bold">₹{totalCashSettled.toLocaleString('en-IN')}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Digital (UPI+Card)</p><p className="text-2xl font-bold">₹{totalDigital.toLocaleString('en-IN')}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Net Variance</p><p className={cn("text-2xl font-bold", netVariance < 0 ? "text-destructive" : netVariance > 0 ? "text-warning" : "text-success")}>₹{netVariance.toLocaleString('en-IN')}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Safe Drops</p><p className="text-2xl font-bold">₹{totalSafeDrop.toLocaleString('en-IN')}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-xs text-muted-foreground mb-1">Float Left (latest shift)</p><p className="text-2xl font-bold">₹{latestFloat.toLocaleString('en-IN')}</p></CardContent></Card>
      </div>
      {!loadingShifts && recons.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Cash Drawer Handover — by cashier</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-lg border border-border overflow-x-auto">
              <table className="w-full text-xs" data-testid="cashier-handover-table">
                <thead className="bg-muted/50">
                  <tr>
                    {['Cashier', 'Shifts', 'Cash Counted', 'Safe Drop', 'Float Handed Over', 'Over / Short'].map(h => (
                      <th key={h} className="px-3 py-2 text-left font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cashierSummary.map(c => (
                    <tr key={c.cashierId || 'unknown'} className="border-t border-border">
                      <td className="px-3 py-2 font-semibold whitespace-nowrap">{c.cashierName}</td>
                      <td className="px-3 py-2">{c.shifts}{c.shortShifts > 0 && <span className="ml-1 text-destructive">({c.shortShifts} short)</span>}</td>
                      <td className="px-3 py-2">₹{c.cashCounted.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2">₹{c.safeDrop.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2">₹{c.floatHandedOver.toLocaleString('en-IN')}</td>
                      <td className="px-3 py-2">
                        <span className={cn("font-bold", c.variance < 0 ? "text-destructive" : c.variance > 0 ? "text-warning" : "text-success")}>
                          ₹{c.variance.toLocaleString('en-IN')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {floatGaps.length > 0 ? (
              <p className="text-xs text-destructive font-medium">
                {floatGaps.length} shift{floatGaps.length > 1 ? 's' : ''} opened with a different amount than the float the previous cashier left. See the Float column below.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Each shift in this period opened with the float the previous cashier left, where a float was recorded.</p>
            )}
          </CardContent>
        </Card>
      )}
      {loadingShifts ? (
        <div className="py-8 text-center text-sm text-muted-foreground">Loading shifts...</div>
      ) : recons.length === 0 ? (
        <div className="py-8 text-center text-sm text-muted-foreground">No shifts found for the selected period.</div>
      ) : (
        <div className="rounded-lg border border-border overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/50">
              <tr>
                {['Date / Shift', 'Cashier', 'Duration', 'Cash Sales', 'Expected', 'Actual', 'Variance', 'Safe Drop', 'Float', 'Float Confirmed By', ...(hasProviderPayments ? ['UPI vs Provider'] : []), 'Total Sales', 'Bills'].map(h => (
                  <th key={h} className="px-3 py-2 text-left font-semibold text-muted-foreground whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recons.map(r => {
                const dur = r.closed_at && r.opened_at ? Math.round((new Date(r.closed_at).getTime() - new Date(r.opened_at).getTime()) / 60000) : null;
                return (
                  <tr key={r.id} className="border-t border-border hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2 whitespace-nowrap">
                      <p className="font-semibold">{r.shift_name || 'General Shift'}</p>
                      <p className="text-muted-foreground">{format(new Date(r.opened_at), 'dd MMM, hh:mm a')}</p>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{cashierOf(r)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{dur != null ? `${dur} min` : '—'}</td>
                    <td className="px-3 py-2">₹{(r.cash_sales || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">₹{(r.expected_cash || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">₹{(r.actual_cash || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">
                      <span className={cn("font-bold", r.variance < 0 ? "text-destructive" : r.variance > 0 ? "text-warning" : "text-success")}>
                        ₹{(r.variance || 0).toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.safe_drop != null ? `₹${Number(r.safe_drop).toLocaleString('en-IN')}` : '—'}
                      {(dropsByShift.get(r.shift_id || '') || []).map(d => (
                        <p key={d.id} className="text-muted-foreground" data-testid="mid-shift-drop">
                          Mid-shift ₹{Number(d.amount).toLocaleString('en-IN')} · {format(new Date(d.created_at), 'hh:mm a')} · taken by {d.taken_by}
                          {d.recorded_by && cashierNames[d.recorded_by] ? ` · entered by ${cashierNames[d.recorded_by]}` : ''}
                        </p>
                      ))}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.handover_float != null ? `₹${Number(r.handover_float).toLocaleString('en-IN')}` : '—'}
                      {floatGapByShift.has(r.id) && (
                        <p className="text-destructive font-medium">
                          Opened ₹{floatGapByShift.get(r.id)!.openingCash.toLocaleString('en-IN')}, previous float ₹{floatGapByShift.get(r.id)!.expectedFloat.toLocaleString('en-IN')}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {r.float_accepted_by ? (
                        <>
                          <p className="font-semibold">{cashierNames[r.float_accepted_by] || 'Staff login'}</p>
                          <p className={cn(Number(r.float_accepted_amount) !== Number(r.handover_float ?? r.float_accepted_amount) ? "text-destructive font-medium" : "text-muted-foreground")}>
                            ₹{Number(r.float_accepted_amount || 0).toLocaleString('en-IN')}{r.float_accepted_at ? ` · ${format(new Date(r.float_accepted_at), 'dd MMM, hh:mm a')}` : ''}
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Not confirmed yet{r.handover_staff ? ` (for ${r.handover_staff})` : ''}</span>
                      )}
                    </td>
                    {hasProviderPayments && (
                      <td className="px-3 py-2 whitespace-nowrap">
                        <p>Recorded ₹{recordedUpi(r).toLocaleString('en-IN')}</p>
                        <p className={cn(recordedUpi(r) > (providerByShift[r.id] || 0) ? "text-warning font-medium" : "text-muted-foreground")}>
                          Provider ₹{(providerByShift[r.id] || 0).toLocaleString('en-IN')}
                        </p>
                      </td>
                    )}
                    <td className="px-3 py-2">₹{(r.total_sales || 0).toLocaleString('en-IN')}</td>
                    <td className="px-3 py-2">{r.total_bills}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const Reports: React.FC = () => {
  useRealTimeUpdates();
  const { profile , adminProfileId } = useAuth();
  const { t } = useTranslation();
  const adminId = adminProfileId;
  const { branchFilterId, activeBranch, isAllBranchesView, branches } = useBranchScopedQuery(() => fetchReports());

  const branchMap = useMemo(() => {
    const map = new Map<string, string>();
    (branches || []).forEach(b => {
      map.set(b.id, b.name);
    });
    return map;
  }, [branches]);
  const navigate = useNavigate();
  const [zReportOpen, setZReportOpen] = useState(false);
  const [dateRange, setDateRange] = useState('today');
  const [hourRange, setHourRange] = useState(12);
  const [customStartDate, setCustomStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [customEndDate, setCustomEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [unpaidDues, setUnpaidDues] = useState<number>(0);
  const [itemReports, setItemReports] = useState<ItemReport[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [purchasePayments, setPurchasePayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBill, setSelectedBill] = useState<Bill | null>(null);
  const [billFilter, setBillFilter] = useState('processed');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'all' | 'dine_in' | 'parcel' | 'online'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [itemSortBy, setItemSortBy] = useState<'amount' | 'quantity'>('amount');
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
    whatsappBillShareEnabled?: boolean;
    gstin?: string;
  } | null>(null);

  const [selectedBillSettings, setSelectedBillSettings] = useState<any>(null);

  // Reprint speed: shop/branch settings never change between two prints of the
  // same branch, so resolve them once per branch and reuse (also de-dupes
  // concurrent lookups) instead of 3-5 round trips on every print click.
  const settingsCacheRef = useRef<Map<string, Promise<any>>>(new Map());

  const fetchSettingsForBill = (bill: Bill) => {
    const key = bill.branch_id || 'default';
    const cached = settingsCacheRef.current.get(key);
    if (cached) return cached;
    const promise = fetchSettingsForBillUncached(bill).then((res) => {
      // Don't cache failures — retry next time.
      if (!res) settingsCacheRef.current.delete(key);
      return res;
    }).catch((e) => {
      settingsCacheRef.current.delete(key);
      throw e;
    });
    settingsCacheRef.current.set(key, promise);
    return promise;
  };

  const fetchSettingsForBillUncached = async (bill: Bill) => {

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return null;
      // shop_settings.user_id = Auth UID (not Profile UUID)
      let targetAuthId = session.user.id;
      if (profile?.role === 'user' && profile.admin_id) {
        const { data: parentProfile } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('id', profile.admin_id)
          .single();
        if (parentProfile?.user_id) targetAuthId = parentProfile.user_id;
      }

      let query = supabase.from('shop_settings').select('*').eq('user_id', targetAuthId);
      if (bill.branch_id) {
        query = query.eq('branch_id', bill.branch_id);
      } else {
        query = query.is('branch_id', null);
      }
      let { data, error } = await query.maybeSingle();

      // Fallback: main branch or any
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

      // Fetch branch details directly from branch table to override
      let branchDetails = null;
      if (bill.branch_id) {
        const { data: branchData } = await supabase
          .from('branches')
          .select('*')
          .eq('id', bill.branch_id)
          .maybeSingle();
        branchDetails = branchData;
      }

      if (data) {
        return {
          shopName: (branchDetails?.shop_name && branchDetails.shop_name.trim()) || data.shop_name || '',
          address: (branchDetails?.address && branchDetails.address.trim()) || data.address || '',
          contactNumber: (branchDetails?.contact_number && branchDetails.contact_number.trim()) || data.contact_number || '',
          logoUrl: (branchDetails?.logo_url && branchDetails.logo_url.trim()) || data.logo_url || '',
          facebook: data.facebook || '',
          showFacebook: data.show_facebook,
          instagram: data.instagram || '',
          showInstagram: data.show_instagram,
          whatsapp: data.whatsapp || '',
          showWhatsapp: data.show_whatsapp,
          whatsappBillShareEnabled: data.whatsapp_bill_share_enabled !== false,
          gstin: data.gstin || '',
          printerWidth: data.printer_width || '58mm',
          billFontFamily: data.bill_font_family || '',
          billFontScale: data.bill_font_scale || 1,
          billBottomText: data.bill_bottom_text || ''
        };
      }
    } catch (e) {
      console.error("Failed to fetch settings for bill", e);
    }
    return null;
  };

  useEffect(() => {
    if (!selectedBill) {
      setSelectedBillSettings(null);
      return;
    }
    const loadSelectedBillSettings = async () => {
      const settings = await fetchSettingsForBill(selectedBill);
      if (settings) {
        setSelectedBillSettings(settings);
      }
    };
    loadSelectedBillSettings();
  }, [selectedBill]);

  // Warm the print path (settings + logo bitmap) as soon as the page is idle,
  // so the first "reprint" click goes straight to the printer.
  useEffect(() => {
    if (!profile) return;
    const warm = async () => {
      try {
        const settings = await fetchSettingsForBill({ branch_id: null } as any);
        if (settings?.logoUrl) {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.src = settings.logoUrl;
        }
      } catch { /* warming is best-effort */ }
    };
    const id = window.setTimeout(warm, 400);
    return () => window.clearTimeout(id);
  }, [profile]);



  // Delete confirmation dialog state
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [billToDelete, setBillToDelete] = useState<string | null>(null);
  const [restoreConfirmOpen, setRestoreConfirmOpen] = useState(false);
  const [billToRestore, setBillToRestore] = useState<string | null>(null);

  // WhatsApp share state
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [showWhatsappInput, setShowWhatsappInput] = useState(false);
  const [sharingImage, setSharingImage] = useState(false);

  // Handle WhatsApp share for selected bill
  const handleWhatsAppShareBill = async (bill: Bill, mode: 'text' | 'image' = 'text') => {
    // Text mode requires phone number; image mode does not
    if (mode === 'text') {
      if (!whatsappPhone.trim()) {
        toast({ title: "Enter phone number", description: "Please enter customer's phone number for text share", variant: "destructive" });
        return;
      }
      if (!isValidPhoneNumber(whatsappPhone)) {
        toast({ title: "Invalid phone", description: "Enter a valid 10-digit mobile number", variant: "destructive" });
        return;
      }
    }

    const settings = await fetchSettingsForBill(bill) || billSettings;
    const subtotal = (bill.bill_items || []).reduce((sum, item) => sum + item.total, 0);
    const billDate = new Date(bill.created_at);

    if (mode === 'image') {
      // Image mode
      setSharingImage(true);
      const billData: BillImageData = {
        billNo: bill.bill_no,
        shopName: settings?.shopName || profile?.hotel_name || 'Hotel',
        address: settings?.address,
        phone: settings?.contactNumber,
        gstin: settings?.gstin,
        items: (bill.bill_items || []).map(item => ({
          name: (() => { const n = item.items?.name || (item as any).item_name_override || (item as any).name || 'Item'; return n.startsWith('Calci ') ? n.replace(/^Calci /, '') : n; })(),
          quantity: item.quantity,
          total: item.total,
          unit: item.items?.unit || (item as any).unit || 'pcs',
          price: item.price,
          base_value: item.items?.base_value || 1
        })),
        subtotal,
        discount: bill.discount,
        additionalCharges: bill.additional_charges || [],
        total: bill.total_amount,
        date: format(billDate, 'dd/MM/yyyy'),
        time: format(billDate, 'hh:mm a'),
        paymentMethod: bill.payment_mode,
        totalItemsCount: (bill.bill_items || []).length,
        smartQtyCount: calculateSmartQtyCount((bill.bill_items || []).map(bi => ({ quantity: bi.quantity, unit: bi.items?.unit || (bi as any).unit || 'pcs' }))),
        paymentDetails: bill.payment_details as Record<string, number> | undefined,
        taxSummary: bill.tax_summary ? (typeof bill.tax_summary === 'string' ? bill.tax_summary : JSON.stringify(bill.tax_summary)) : undefined,
        totalTax: bill.total_tax || undefined,
        isComposition: (bill as any).is_composition || undefined,
        roundOff: (bill as any).round_off || undefined,
        orderType: (bill as any).order_type || undefined,
        fontFamily: settings?.billFontFamily || getStoredBillFont(bill.branch_id || undefined),
        fontScale: settings?.billFontScale ? Number(settings.billFontScale) : getStoredBillFontScale(bill.branch_id || undefined),
        footerMessage: settings?.billBottomText || getStoredFooterMessage(bill.branch_id || undefined)
      };
      shareBillImageViaWhatsApp('', billData).then(result => {
        setSharingImage(false);
        if (result.success) {
          setWhatsappPhone('');
          setShowWhatsappInput(false);
          toast({
            title: result.method === 'share' ? 'Bill Image Shared!' : 'Bill Image Downloaded',
            description: result.method === 'share' ? 'Shared via WhatsApp' : 'Image downloaded. Attach in WhatsApp.',
          });
        } else {
          toast({ title: "Share Failed", description: result.error, variant: "destructive" });
        }
      }).catch(() => setSharingImage(false));
    } else {
      // Text mode
      const message = formatBillMessage({
        billNo: bill.bill_no,
        shopName: settings?.shopName || profile?.hotel_name || 'Hotel',
        gstin: settings?.gstin,
        items: (bill.bill_items || []).map(item => ({
          name: (() => { const n = item.items?.name || item.item_name_override || 'Item'; return n.startsWith('Calci ') ? n.replace(/^Calci /, '') : n; })(),
          quantity: item.quantity,
          total: item.total,
          unit: item.items?.unit,
          price: item.price,
          base_value: item.items?.base_value
        })),
        subtotal,
        discount: bill.discount,
        additionalCharges: bill.additional_charges || [],
        total: bill.total_amount,
        date: format(billDate, 'dd/MM/yyyy'),
        time: format(billDate, 'hh:mm a'),
        paymentMethod: bill.payment_mode,
        taxSummary: bill.tax_summary ? (typeof bill.tax_summary === 'string' ? bill.tax_summary : JSON.stringify(bill.tax_summary)) : undefined,
        totalTax: bill.total_tax || undefined,
        isComposition: (bill as any).is_composition || undefined,
        roundOff: (bill as any).round_off || undefined,
        orderType: (bill as any).order_type || undefined
      });

      shareViaWhatsApp(whatsappPhone, message);
      setWhatsappPhone('');
      setShowWhatsappInput(false);
      toast({ title: "Opening WhatsApp", description: "Bill details ready to send" });
    }
  };

  // Cache-first loading: localStorage first, then Supabase sync
  useEffect(() => {
    const headerKey = branchFilterId ? `hotel_pos_bill_header_${branchFilterId}` : 'hotel_pos_bill_header';
    // 1. Instant load from localStorage (cache)
    const savedSettings = localStorage.getItem(headerKey) ?? localStorage.getItem('hotel_pos_bill_header');
    if (savedSettings) {
      try {
        const parsed = JSON.parse(savedSettings);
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
          whatsappBillShareEnabled: parsed.whatsappBillShareEnabled !== false,
          gstin: parsed.gstin || ''
        });
      } catch (e) { /* ignore parse errors */ }
    }

    // 2. Background sync from Supabase
    const syncFromSupabase = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      // shop_settings.user_id = Auth UID (not Profile UUID)
      let targetAuthId = user.id;
      if (profile?.role === 'user' && profile.admin_id) {
        const { data: parentProfile } = await supabase
          .from('profiles')
          .select('user_id')
          .eq('id', profile.admin_id)
          .single();
        if (parentProfile?.user_id) targetAuthId = parentProfile.user_id;
      }

      let query = supabase.from('shop_settings').select('*').eq('user_id', targetAuthId);
      if (branchFilterId) {
        query = query.eq('branch_id', branchFilterId);
      } else {
        query = query.is('branch_id', null);
      }
      let { data, error } = await query.maybeSingle();

      // Fallback: main branch or any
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
          whatsappBillShareEnabled: data.whatsapp_bill_share_enabled !== false,
          gstin: data.gstin || ''
        };
        setBillSettings(settings);
        // Update cache
        const headerKey = branchFilterId ? `hotel_pos_bill_header_${branchFilterId}` : 'hotel_pos_bill_header';
        localStorage.setItem(headerKey, JSON.stringify(settings));
      }
    };

    syncFromSupabase();
  }, [branchFilterId, activeBranch]);

  const fetchReportsCallback = useCallback(() => {
    fetchReports();
  }, [dateRange, customStartDate, customEndDate, billFilter, hourRange]);

  useEffect(() => {
    fetchReportsCallback();
  }, [fetchReportsCallback]);

  // Real-time subscription for bills changes
  useEffect(() => {
    const channel = supabase
      .channel('reports-bills-realtime')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bills',
        },
        () => {
          // Invalidate cache and refetch
          invalidateRelatedData('bills');
          fetchReportsCallback();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchReportsCallback]);

  // Listen for custom bills-updated event and visibility change
  useEffect(() => {
    const handleBillsUpdated = () => {
      console.log('Bills updated event received, invalidating cache and refreshing...');
      invalidateRelatedData('bills');
      fetchReportsCallback();
    };

    window.addEventListener('bills-updated', handleBillsUpdated);

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        invalidateRelatedData('bills');
        fetchReportsCallback();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Also listen for cross-tab events
    const bc = new BroadcastChannel('zenpos-events');
    bc.onmessage = (event) => {
      if (event.data?.type === 'bills-updated') {
        handleBillsUpdated();
      }
    };

    return () => {
      window.removeEventListener('bills-updated', handleBillsUpdated);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      bc.close();
    };
  }, [fetchReportsCallback]);

  const getDateFilter = () => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    switch (dateRange) {
      case 'hourly': {
        const startByHours = new Date(today);
        const safeHours = Math.max(1, Math.min(hourRange, 24));
        startByHours.setHours(startByHours.getHours() - safeHours);
        return { start: startByHours.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
      }

      case 'today':
        return { start: today.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
      case 'yesterday':
        return { start: yesterday.toISOString().split('T')[0], end: yesterday.toISOString().split('T')[0] };
      case 'week': {
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - 7);
        return { start: weekStart.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
      }
      case 'month': {
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        return { start: monthStart.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
      }
      case 'year': {
        const yearStart = new Date(today.getFullYear(), 0, 1);
        return { start: yearStart.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
      }
      case 'all':
        return { start: '2000-01-01', end: today.toISOString().split('T')[0] };
      case 'custom':
        // Validate custom dates
        if (!customStartDate || !customEndDate) {
          return { start: today.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
        }
        if (new Date(customEndDate) < new Date(customStartDate)) {
          toast({
            title: "Invalid Date Range",
            description: "End date cannot be before start date",
            variant: "destructive",
          });
          return { start: customStartDate, end: customStartDate };
        }
        return { start: customStartDate, end: customEndDate };
      default:
        return { start: today.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
    }
  };

  const fetchReports = async () => {
    if (dateRange === 'custom' && (!customStartDate || !customEndDate)) return;

    setLoading(true);

    try {
      const { start, end } = getDateFilter();
      const isOffline = !navigator.onLine;

      // OFFLINE MODE - Load from IndexedDB cache
      if (isOffline) {
        console.log('📴 Offline mode: Loading reports from cache...');

        try {
          const cachedBills = await offlineManager.getCachedBills();

          // Filter by date range
          let filteredBills = cachedBills.filter((bill: any) => {
            const billDate = bill.date;
            return billDate >= start && billDate <= end;
          });

          // Apply deleted/processed filter
          if (billFilter === 'processed') {
            filteredBills = filteredBills.filter((bill: any) => !bill.is_deleted);
          } else {
            filteredBills = filteredBills.filter((bill: any) => bill.is_deleted);
          }

          // Sort by created_at descending
          filteredBills.sort((a: any, b: any) => {
            const dateA = new Date(a.created_at || a.date).getTime();
            const dateB = new Date(b.created_at || b.date).getTime();
            return dateB - dateA;
          });

          // Apply hourly filter if needed
          if (dateRange === 'hourly') {
            const now = new Date();
            const safeHours = Math.max(1, Math.min(hourRange, 24));
            const fromTime = new Date(now.getTime() - safeHours * 60 * 60 * 1000);

            filteredBills = filteredBills.filter((bill: any) => {
              const createdAt = bill.created_at ? new Date(bill.created_at) : new Date(bill.date);
              return createdAt >= fromTime && createdAt <= now;
            });
          }

          // Generate item reports from cached bills
          const itemReportMap = new Map();
          if (billFilter === 'processed') {
            filteredBills.forEach((bill: any) => {
              bill.bill_items?.forEach((item: any) => {
                const key = item.items?.name || item.name || 'Unknown';
                const existing = itemReportMap.get(key);

                if (existing) {
                  existing.total_quantity += item.quantity;
                  existing.total_revenue += item.total;
                } else {
                  itemReportMap.set(key, {
                    item_name: item.items?.name || item.name || 'Unknown',
                    category: item.items?.category || item.category || 'Unknown',
                    total_quantity: item.quantity,
                    total_revenue: item.total,
                    unit: item.items?.unit || item.unit
                  });
                }
              });
            });
          }

          setBills(filteredBills.map((bill: any) => {
            let parsedCharges: { name: string; amount: number }[] = [];
            if (bill.additional_charges) {
              if (typeof bill.additional_charges === 'string') {
                try {
                  parsedCharges = JSON.parse(bill.additional_charges);
                } catch {
                  parsedCharges = [];
                }
              } else if (Array.isArray(bill.additional_charges)) {
                parsedCharges = bill.additional_charges as any;
              }
            }
            return {
              ...bill,
              payment_details: (bill.payment_details as any) || {},
              additional_charges: parsedCharges
            };
          }));
          setExpenses([]); // Expenses not cached offline for now
          setItemReports(Array.from(itemReportMap.values()));

          console.log(`📴 Loaded ${filteredBills.length} bills from offline cache`);
        } catch (offlineError) {
          console.error('Error loading offline data:', offlineError);
          setBills([]);
          setExpenses([]);
          setItemReports([]);
        }

        setLoading(false);
        return;
      }

      // ONLINE MODE — re-check the Reports permission on the server first, so a
      // staff member whose access was just removed can't keep loading bills.
      {
        const { data: authData } = await supabase.auth.getUser();
        const uid = authData?.user?.id;
        const { data: allowed, error: permErr } = uid
          ? await (supabase as any).rpc('has_page_permission', { _user_id: uid, _page_name: 'reports' })
          : { data: false, error: null };
        if (!uid || permErr || allowed !== true) {
          setBills([]);
          setExpenses([]);
          setItemReports([]);
          setLoading(false);
          toast({ title: 'Access removed', description: 'You no longer have permission to view reports.', variant: 'destructive' });
          return;
        }
      }

      // ONLINE MODE - Fetch from Supabase with caching
      const cacheKey = `${CACHE_KEYS.REPORTS}_${adminId}_${branchFilterId || 'all'}_${billFilter}_${start}_${end}_${dateRange === 'hourly' ? hourRange : ''}`;

      const reportData = await cachedFetch(
        cacheKey,
        async () => {
          // Fetch bills based on filter — branch-scoped
          let billsQuery: any = supabase
            .from('bills')
            .select(`
              *,
              bill_items (
                *,
                items (
                  name,
                  category,
                  is_active,
                  unit,
                  base_value,
                  purchase_rate
                )
              )
            `)
            .eq('admin_id', adminId)
            .gte('date', start)
            .lte('date', end)
            .order('created_at', { ascending: false });
          if (branchFilterId) billsQuery = billsQuery.eq('branch_id', branchFilterId);

          // Apply filter for deleted/processed bills
          if (billFilter === 'processed') {
            billsQuery = billsQuery.or('is_deleted.is.null,is_deleted.eq.false');
          } else {
            billsQuery = billsQuery.eq('is_deleted', true);
          }

          const { data: liveBills, error: billsError } = await billsQuery;
          const archivedBills = await fetchArchivedBills({ adminId, start, end, branchId: branchFilterId, deleted: billFilter !== 'processed' });
          const billsData = mergeBills(liveBills || [], archivedBills);

          // Fetch Khata / Unpaid Dues
          const { data: customersData } = await supabase.from('customers').select('current_balance').eq('admin_id', adminId).gt('current_balance', 0);
          const unpaid = customersData?.reduce((sum, c) => sum + (Number(c.current_balance) || 0), 0) || 0;
          setUnpaidDues(unpaid);

          if (billsError) throw billsError;

          let filteredBillsData = billsData || [];

          if (dateRange === 'hourly') {
            const now = new Date();
            const safeHours = Math.max(1, Math.min(hourRange, 24));
            const fromTime = new Date(now.getTime() - safeHours * 60 * 60 * 1000);

            filteredBillsData = filteredBillsData.filter((bill: any) => {
              const createdAt = bill.created_at ? new Date(bill.created_at) : new Date(bill.date);
              return createdAt >= fromTime && createdAt <= now;
            });
          }

          let expensesData = [];
          let purchasesData = [];
          let paymentsData: any[] = [];
          const itemReportMap = new Map();

          // Only fetch expenses, purchases and item reports for processed bills
          if (billFilter === 'processed') {
            // Fetch expenses — branch-scoped
            let expensesQ: any = supabase
              .from('expenses')
              .select('*')
              .eq('admin_id', adminId)
              .gte('date', start)
              .lte('date', end)
              .order('date', { ascending: false });
            if (branchFilterId) expensesQ = expensesQ.eq('branch_id', branchFilterId);
            const { data: expensesResult, error: expensesError } = await expensesQ;

            if (expensesError) throw expensesError;
            expensesData = expensesResult || [];

            // Fetch purchases — client-isolated
            const purchasesQ: any = supabase
              .from('purchases')
              .select(`
                id,
                purchase_date,
                total_amount,
                purchase_items (
                  id,
                  quantity,
                  rate,
                  total,
                  purchase_distributions (
                    branch_id,
                    quantity
                  )
                )
              `)
              .eq('admin_id', adminId)
              .gte('purchase_date', start)
              .lte('purchase_date', end);

            const { data: purchasesResult, error: purchasesError } = await purchasesQ;
            if (purchasesError) throw purchasesError;
            purchasesData = purchasesResult || [];

            // Fetch purchase payments — client-isolated
            const paymentsQ: any = (supabase as any)
              .from('purchase_payments')
              .select('*')
              .eq('admin_id', adminId)
              .gte('payment_date', start)
              .lte('payment_date', end);
            const { data: paymentsResult, error: paymentsError } = await paymentsQ;
            if (paymentsError) throw paymentsError;
            paymentsData = paymentsResult || [];

            // Generate item reports
            filteredBillsData.forEach((bill: any) => {
              bill.bill_items?.forEach((item: any) => {
                const key = item.items?.name || item.item_name_override || 'Unknown';
                const category = item.items?.category || (item.billing_type === 'calci' ? 'Calculator' : 'Unknown');

                const existing = itemReportMap.get(key);

                if (existing) {
                  existing.total_quantity += item.quantity;
                  existing.total_revenue += item.total;
                } else {
                  itemReportMap.set(key, {
                    item_name: key,
                    category: category,
                    total_quantity: item.quantity,
                    total_revenue: item.total,
                    unit: item.items?.unit || 'pcs'
                  });
                }
              });
            });
          }

          // Cache bills to IndexedDB for offline access
          for (const bill of filteredBillsData) {
            try {
              await offlineManager.cacheBill(bill);
            } catch (e) {
              // Ignore caching errors
            }
          }

          return {
            bills: filteredBillsData,
            expenses: expensesData,
            purchases: purchasesData,
            purchasePayments: paymentsData,
            itemReports: Array.from(itemReportMap.values())
          };
        },
        2 * 60 * 1000 // 2 minutes cache
      );

      setBills(reportData.bills.map(bill => {
        // Handle additional_charges: could be array, JSON string, or null
        let parsedCharges: { name: string; amount: number }[] = [];
        if (bill.additional_charges) {
          if (typeof bill.additional_charges === 'string') {
            try {
              parsedCharges = JSON.parse(bill.additional_charges);
            } catch {
              parsedCharges = [];
            }
          } else if (Array.isArray(bill.additional_charges)) {
            parsedCharges = bill.additional_charges as any;
          }
        }

        return {
          ...bill,
          payment_details: (bill.payment_details as any) || {},
          additional_charges: parsedCharges
        };
      }));
      
      // --- DATA PRIVACY: Merge local-only bills from IndexedDB ---
      const privacyBranchKey = branchFilterId ? `privacy_storage_mode_${branchFilterId}` : 'privacy_storage_mode';
      const privacyMode = localStorage.getItem(privacyBranchKey) || localStorage.getItem('privacy_storage_mode') || 'cloud';
      const superAdminBlockedCloud = (profile?.client_permissions as any)?.allow_cloud_storage === false;
      
      if (superAdminBlockedCloud || privacyMode === 'local') {
        try {
          const localBills = await offlineManager.getCachedBills();
          const filteredLocalBills = localBills.filter((bill: any) => {
            const billDate = bill.date;
            const dateMatch = billDate >= start && billDate <= end;
            const deletedMatch = billFilter === 'processed' ? !bill.is_deleted : bill.is_deleted;
            const branchMatch = !branchFilterId || bill.branch_id === branchFilterId;
            return dateMatch && deletedMatch && branchMatch && bill.is_local_only;
          });
          
          if (filteredLocalBills.length > 0) {
            setBills(prev => {
              // Merge: add local bills that aren't already in cloud results (by ID)
              const existingIds = new Set(prev.map(b => b.id));
              const newLocalBills = filteredLocalBills
                .filter((b: any) => !existingIds.has(b.id))
                .map((bill: any) => {
                  let parsedCharges: { name: string; amount: number }[] = [];
                  if (bill.additional_charges) {
                    if (typeof bill.additional_charges === 'string') {
                      try { parsedCharges = JSON.parse(bill.additional_charges); } catch { parsedCharges = []; }
                    } else if (Array.isArray(bill.additional_charges)) {
                      parsedCharges = bill.additional_charges;
                    }
                  }
                  return { ...bill, payment_details: bill.payment_details || {}, additional_charges: parsedCharges };
                });
              return [...prev, ...newLocalBills].sort((a, b) => 
                new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
              );
            });
          }
        } catch (localErr) {
          console.warn('[Privacy] Failed to load local bills for merge:', localErr);
        }
      }

      setExpenses(reportData.expenses);
      setPurchases(reportData.purchases || []);
      setPurchasePayments(reportData.purchasePayments || []);
      setItemReports(reportData.itemReports);

    } catch (error) {
      console.error('Error fetching reports:', error);

      // Try to load from offline cache as fallback
      try {
        console.log('⚠️ Online fetch failed, trying offline cache...');
        setExpenses([]);
        setPurchases([]);
        setPurchasePayments([]);
        const cachedBills = await offlineManager.getCachedBills();
        if (cachedBills.length > 0) {
          const { start, end } = getDateFilter();
          const filteredBills = cachedBills.filter((bill: any) => {
            const billDate = bill.date;
            return billDate >= start && billDate <= end && !bill.is_deleted;
          });
          setBills(filteredBills);
          toast({
            title: "Offline Mode",
            description: `Showing ${filteredBills.length} cached bills`,
          });
        } else {
          toast({
            title: "Error",
            description: "Failed to fetch reports and no cached data available",
            variant: "destructive",
          });
        }
      } catch (cacheError) {
        toast({
          title: "Error",
          description: "Failed to fetch reports",
          variant: "destructive",
        });
      }
    } finally {
      setLoading(false);
    }
  };

  // Trigger delete confirmation dialog
  const handleDeleteClick = (billId: string) => {
    if (!canMutateHistoricalBill(bills.find(bill => bill.id === billId))) return;
    setBillToDelete(billId);
    setDeleteConfirmOpen(true);
  };

  // Actually delete the bill (called after confirmation)
  const confirmDeleteBill = async () => {
    if (!billToDelete) return;
    if (!canMutateHistoricalBill(bills.find(bill => bill.id === billToDelete))) return;

    try {
      // Get bill items to restore stock (include unlimited_stock flag)
      const { data: billItems } = await supabase
        .from('bill_items')
        .select('item_id, quantity')
        .eq('bill_id', billToDelete);

      // Mark bill as deleted
      const { error } = await supabase
        .from('bills')
        .update({ is_deleted: true })
        .eq('id', billToDelete);

      if (error) throw error;

      // Restore stock for each item (skip unlimited stock items)
      if (billItems) {
        for (const item of billItems) {
          if (!item.item_id) continue;

          // Check if item has unlimited stock — if so, skip restoration
          const { data: itemData } = await supabase
            .from('items')
            .select('unlimited_stock')
            .eq('id', item.item_id)
            .single();

          if (itemData?.unlimited_stock) continue; // Skip unlimited stock items

          const { data: recipeParts, error: recipeErr } = await supabase
            .from('recipes')
            .select('ingredient_id, quantity')
            .eq('item_id', item.item_id);

          if (!recipeErr && recipeParts && recipeParts.length > 0) {
            // Recipe exists: add back ingredient quantities
            for (const part of recipeParts) {
              const { data: currentIng } = await supabase
                .from('ingredients')
                .select('stock_quantity')
                .eq('id', part.ingredient_id)
                .single();

              if (currentIng) {
                const totalRestoration = Number(part.quantity) * Number(item.quantity);
                await supabase
                  .from('ingredients')
                  .update({ stock_quantity: toStoredQuantity2((Number(currentIng.stock_quantity) || 0) + totalRestoration) })
                  .eq('id', part.ingredient_id);
              }
            }
          } else {
            // Fallback: Restore standard menu item stock
            const { data: currentItem } = await supabase
              .from('items')
              .select('stock_quantity, selling_unit, inventory_unit, unit')
              .eq('id', item.item_id)
              .single();

            if (currentItem) {
              const sellUnit = currentItem.selling_unit || currentItem.unit;
              const invUnit = currentItem.inventory_unit;
              const adjustmentInInvUnit = convertToInventoryUnit(item.quantity, sellUnit, invUnit);
              await supabase
                .from('items')
                .update({ stock_quantity: toStoredQuantity2((currentItem.stock_quantity || 0) + adjustmentInInvUnit) })
                .eq('id', item.item_id);
            }
          }
        }
      }

      toast({
        title: "Success",
        description: "Bill deleted successfully and stock restored",
      });

      // Invalidate related caches and refresh
      invalidateRelatedData('bills');
      
      // Dispatch real-time events to update other pages and tabs instantly
      window.dispatchEvent(new CustomEvent('bills-updated'));
      const bc = new BroadcastChannel('zenpos-events');
      bc.postMessage({ type: 'bills-updated' });
      setTimeout(() => bc.close(), 100);

      fetchReports();
    } catch (error) {
      console.error('Error deleting bill:', error);
      toast({
        title: "Error",
        description: "Failed to delete bill",
        variant: "destructive",
      });
    } finally {
      setDeleteConfirmOpen(false);
      setBillToDelete(null);
    }
  };

  // Trigger restore confirmation dialog
  const handleRestoreClick = (billId: string) => {
    if (!canMutateHistoricalBill(bills.find(bill => bill.id === billId))) return;
    setBillToRestore(billId);
    setRestoreConfirmOpen(true);
  };

  // Actually restore the bill (called after confirmation)
  const confirmRestoreBill = async () => {
    if (!billToRestore) return;
    if (!canMutateHistoricalBill(bills.find(bill => bill.id === billToRestore))) return;

    try {
      // Get bill items to reduce stock
      const { data: billItems } = await supabase
        .from('bill_items')
        .select('item_id, quantity')
        .eq('bill_id', billToRestore);

      // Restore bill
      const { error } = await supabase
        .from('bills')
        .update({ is_deleted: false })
        .eq('id', billToRestore);

      if (error) throw error;

      // Reduce stock for each item (skip unlimited stock items)
      if (billItems) {
        for (const item of billItems) {
          if (!item.item_id) continue;

          // Check if item has unlimited stock — if so, skip deduction
          const { data: itemData } = await supabase
            .from('items')
            .select('unlimited_stock')
            .eq('id', item.item_id)
            .single();

          if (itemData?.unlimited_stock) continue; // Skip unlimited stock items

          const { data: recipeParts, error: recipeErr } = await supabase
            .from('recipes')
            .select('ingredient_id, quantity')
            .eq('item_id', item.item_id);

          if (!recipeErr && recipeParts && recipeParts.length > 0) {
            // Recipe exists: Deduct each ingredient's stock
            for (const part of recipeParts) {
              const { data: currentIng } = await supabase
                .from('ingredients')
                .select('stock_quantity')
                .eq('id', part.ingredient_id)
                .single();

              if (currentIng) {
                const totalDeduction = Number(part.quantity) * Number(item.quantity);
                const newStock = toStoredQuantity2(Math.max(0, (Number(currentIng.stock_quantity) || 0) - totalDeduction));
                await supabase
                  .from('ingredients')
                  .update({ stock_quantity: newStock })
                  .eq('id', part.ingredient_id);
              }
            }
          } else {
            // Fallback: Deduct standard menu item stock
            const { data: currentItem } = await supabase
              .from('items')
              .select('stock_quantity, selling_unit, inventory_unit, unit')
              .eq('id', item.item_id)
              .single();

            if (currentItem) {
              const sellUnit = currentItem.selling_unit || currentItem.unit;
              const invUnit = currentItem.inventory_unit;
              const deductionInInvUnit = convertToInventoryUnit(item.quantity, sellUnit, invUnit);
              await supabase
                .from('items')
                .update({ stock_quantity: toStoredQuantity2(Math.max(0, (currentItem.stock_quantity || 0) - deductionInInvUnit)) })
                .eq('id', item.item_id);
            }
          }
        }
      }

      toast({
        title: "Success",
        description: "Bill restored successfully"
      });

      // Invalidate caches and refresh
      invalidateRelatedData('bills');
      
      // Dispatch real-time events to update other pages and tabs instantly
      window.dispatchEvent(new CustomEvent('bills-updated'));
      const bc = new BroadcastChannel('zenpos-events');
      bc.postMessage({ type: 'bills-updated' });
      setTimeout(() => bc.close(), 100);

      fetchReports();
    } catch (error) {
      console.error('Error restoring bill:', error);
      toast({
        title: "Error",
        description: "Failed to restore bill",
        variant: "destructive",
      });
    } finally {
      setRestoreConfirmOpen(false);
      setBillToRestore(null);
    }
  };

  const editBill = (bill: Bill) => {
    navigate('/billing', {
      state: {
        editBill: bill,
        editMode: true
      }
    });
  };

  const quickPrintBill = async (bill: Bill) => {
    // Hoisted so the catch-block fallback can also read it
    let settings: any = null;
    try {
      // Ensure we have settings matching the bill's branch
      settings = (await fetchSettingsForBill(bill)) || billSettings;
      const printData = {
        billNo: bill.bill_no,
        date: format(new Date(bill.date), 'MMM dd, yyyy'),
        time: format(new Date(bill.created_at), 'hh:mm a'),
        items: bill.bill_items?.map(item => ({
          name: (() => { const n = item.items?.name || item.item_name_override || 'Item'; return n.startsWith('Calci ') ? n.replace(/^Calci /, '') : n; })(),
          quantity: item.quantity,
          price: item.price,
          total: item.total,
          unit: item.items?.unit,
          base_value: item.items?.base_value,
          selling_unit: (item.items as any)?.selling_unit,
          selling_quantity: (item.items as any)?.selling_quantity
        })) || [],
        subtotal: bill.bill_items?.reduce((sum, item) => sum + item.total, 0) || 0,
        paymentDetails: bill.payment_details as Record<string, number> | undefined,
        additionalCharges: (bill.additional_charges as any[])?.map(charge => ({
          name: charge.name,
          amount: charge.amount
        })) || [],
        discount: bill.discount,
        total: bill.total_amount,
        paymentMethod: bill.payment_mode.toUpperCase(),
        hotelName: profile?.hotel_name || '',
        shopName: settings?.shopName,
        address: settings?.address,
        contactNumber: settings?.contactNumber,
        logoUrl: settings?.logoUrl,
        facebook: settings?.showFacebook !== false ? settings?.facebook : undefined,
        instagram: settings?.showInstagram !== false ? settings?.instagram : undefined,
        whatsapp: settings?.showWhatsapp !== false ? settings?.whatsapp : undefined,
        printerWidth: settings?.printerWidth || '58mm',
        gstin: settings?.gstin,
        totalItemsCount: bill.bill_items?.length || 0,
        smartQtyCount: calculateSmartQtyCount(bill.bill_items?.map(item => ({ quantity: item.quantity, unit: item.items?.unit })) || []),
        orderType: (bill as any).order_type || undefined,
        taxSummary: bill.tax_summary ? (typeof bill.tax_summary === 'string' ? bill.tax_summary : JSON.stringify(bill.tax_summary)) : undefined,
        totalTax: bill.total_tax || undefined,
        isComposition: (bill as any).is_composition || undefined,
        customerGstin: (bill as any).customer_gstin || undefined,
        roundOff: (bill as any).round_off || undefined,
        fontFamily: settings?.billFontFamily || getStoredBillFont(bill.branch_id || undefined),
        fontScale: settings?.billFontScale ? Number(settings.billFontScale) : getStoredBillFontScale(bill.branch_id || undefined),
        footerMessage: settings?.billBottomText || getStoredFooterMessage(bill.branch_id || undefined)
      };

      toast({
        title: "Printing...",
        description: `Sending ${bill.bill_no} to printer`,
      });

      const success = await printReceipt(printData as any);

      if (success) {
        toast({
          title: "Success",
          description: `${bill.bill_no} printed successfully!`,
        });
      } else {
        console.log("Bluetooth print failed (returned false), falling back to browser print");
        await printBrowserReceipt(printData as any);
        // Toast is optional here since browser print dialog will open
      }
    } catch (error) {
      console.error('Print error:', error);
      console.log("Bluetooth print error, falling back to browser print", error);
      // Re-construct printData if needed, but we have it in scope
      const printData = {
        billNo: bill.bill_no,
        date: format(new Date(bill.date), 'MMM dd, yyyy'),
        time: format(new Date(bill.created_at), 'hh:mm a'),
        items: bill.bill_items?.map(item => ({
          name: (() => { const n = item.items?.name || item.item_name_override || 'Item'; return n.startsWith('Calci ') ? n.replace(/^Calci /, '') : n; })(),
          quantity: item.quantity,
          price: item.price,
          total: item.total,
          unit: item.items?.unit,
          base_value: item.items?.base_value,
          selling_unit: (item.items as any)?.selling_unit,
          selling_quantity: (item.items as any)?.selling_quantity
        })) || [],
        subtotal: bill.bill_items?.reduce((sum, item) => sum + item.total, 0) || 0,
        paymentDetails: bill.payment_details as Record<string, number> | undefined,
        additionalCharges: (bill.additional_charges as any[])?.map(charge => ({
          name: charge.name,
          amount: charge.amount
        })) || [],
        discount: bill.discount,
        total: bill.total_amount,
        paymentMethod: bill.payment_mode.toUpperCase(),
        hotelName: profile?.hotel_name || '',
        shopName: settings?.shopName,
        address: settings?.address,
        contactNumber: settings?.contactNumber,
        logoUrl: settings?.logoUrl,
        facebook: settings?.showFacebook !== false ? settings?.facebook : undefined,
        instagram: settings?.showInstagram !== false ? settings?.instagram : undefined,
        whatsapp: settings?.showWhatsapp !== false ? settings?.whatsapp : undefined,
        printerWidth: settings?.printerWidth || '58mm',
        gstin: settings?.gstin,
        totalItemsCount: bill.bill_items?.length || 0,
        smartQtyCount: calculateSmartQtyCount(bill.bill_items?.map(item => ({ quantity: item.quantity, unit: item.items?.unit })) || []),
        orderType: (bill as any).order_type || undefined,
        taxSummary: bill.tax_summary ? (typeof bill.tax_summary === 'string' ? bill.tax_summary : JSON.stringify(bill.tax_summary)) : undefined,
        totalTax: bill.total_tax || undefined,
        isComposition: (bill as any).is_composition || undefined,
        customerGstin: (bill as any).customer_gstin || undefined,
        roundOff: (bill as any).round_off || undefined,
        fontFamily: settings?.billFontFamily || getStoredBillFont(bill.branch_id || undefined),
        fontScale: settings?.billFontScale ? Number(settings.billFontScale) : getStoredBillFontScale(bill.branch_id || undefined),
        footerMessage: settings?.billBottomText || getStoredFooterMessage(bill.branch_id || undefined)
      };
      await printBrowserReceipt(printData as any);
    }
  };

  const activeBills = bills.filter(bill => !bill.is_deleted);
  const totalSales = activeBills.reduce((sum, bill) => sum + bill.total_amount, 0);
  const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);
  const settingsToUse = selectedBillSettings || billSettings;

  // Process Channel data
  const channelSummary = activeBills.reduce((acc, bill) => {
    const channel = (bill.channel || 'store').toLowerCase();
    if (!acc[channel]) {
      acc[channel] = { revenue: 0, count: 0 };
    }
    acc[channel].revenue += Number(bill.total_amount) || 0;
    acc[channel].count += 1;
    return acc;
  }, {} as Record<string, { revenue: number; count: number }>);

  // Ensure all channels exist in summary for clean display
  const channelsToShow = ['store', 'online', 'zomato', 'swiggy'];
  const channelData = channelsToShow.map(ch => {
    const summary = channelSummary[ch] || { revenue: 0, count: 0 };
    return {
      name: ch === 'store' ? '🏪 Store' : ch === 'online' ? '📱 Online' : ch === 'zomato' ? '🍅 Zomato' : '🍊 Swiggy',
      channelId: ch,
      revenue: summary.revenue,
      count: summary.count,
      aov: summary.count > 0 ? summary.revenue / summary.count : 0
    };
  });

  const totalChannelSales = channelData.reduce((sum, c) => sum + c.revenue, 0);

  // Recharts Pie Chart Data
  const COLORS = ['#4361ee', '#10b981', '#ef4444', '#f97316'];
  const pieChartData = channelData
    .filter(c => c.revenue > 0)
    .map((c) => ({
      name: c.name,
      value: c.revenue,
      color: c.channelId === 'store' ? COLORS[0] : c.channelId === 'online' ? COLORS[1] : c.channelId === 'zomato' ? COLORS[2] : COLORS[3]
    }));

  // Compute detailed P&L
  const totalCOGS = activeBills.reduce((sum, bill) => {
    return sum + (bill.bill_items?.reduce((itemSum, item) => {
      const rate = item.items?.purchase_rate || 0;
      const baseVal = item.items?.base_value || 1;
      return itemSum + ((item.quantity / baseVal) * rate);
    }, 0) || 0);
  }, 0);

  const totalPurchases = branchFilterId
    ? purchases.reduce((sum, p) => {
        const linesSum = p.purchase_items?.reduce((lSum: number, l: any) => {
          const dist = l.purchase_distributions?.find((d: any) => d.branch_id === branchFilterId);
          return lSum + (dist ? dist.quantity * (l.rate || 0) : 0);
        }, 0) || 0;
        return sum + linesSum;
      }, 0)
    : purchases.reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0);

  const totalPurchasePayments = purchasePayments.reduce((sum, pay) => {
    const purchase = purchases.find(p => p.id === pay.purchase_id);
    const amt = Number(pay.amount) || 0;
    if (!purchase) {
      return sum + amt;
    }
    if (branchFilterId) {
      const branchAmt = purchase.purchase_items?.reduce((lSum: number, l: any) => {
        const dist = l.purchase_distributions?.find((d: any) => d.branch_id === branchFilterId);
        return lSum + (dist ? dist.quantity * (l.rate || 0) : 0);
      }, 0) || 0;
      const purchaseTotal = Number(purchase.total_amount) || 1;
      const proportion = branchAmt / purchaseTotal;
      return sum + (amt * proportion);
    }
    return sum + amt;
  }, 0);

  const grossProfit = totalSales - totalCOGS;
  const netProfit = grossProfit - totalExpenses;
  const supplierOutstanding = Math.max(0, totalPurchases - totalPurchasePayments);
  const netCashFlow = totalSales - totalPurchasePayments - totalExpenses;
  const profit = netProfit;

  // Menu Engineering: sale lines with purchase cost, scoped to this shop's bills
  const menuSaleLines = useMemo(() => activeBills.flatMap(b => (b.bill_items || []).map(bi => {
    const raw = bi.items?.name || bi.item_name_override || 'Item';
    return {
      name: raw.startsWith('Calci ') ? raw.replace(/^Calci /, '') : raw,
      category: bi.items?.category,
      quantity: Number(bi.quantity) || 0,
      total: Number(bi.total) || 0,
      unitCost: Number(bi.items?.purchase_rate) || 0,
    };
  })), [activeBills]);

  const handleExportAllExcel = () => {
    try {
      const billsForExport = activeBills.map(bill => ({
        bill_no: bill.bill_no,
        date: format(new Date(bill.date), 'MMM dd, yyyy'),
        time: format(new Date(bill.created_at), 'hh:mm a'),
        total_amount: bill.total_amount,
        discount: bill.discount,
        payment_mode: bill.payment_mode.toUpperCase(),
        items_count: bill.bill_items?.length || 0
      }));

      const itemsForExport = itemReports.map(item => ({
        item_name: item.item_name,
        category: item.category,
        total_quantity: item.total_quantity,
        total_revenue: item.total_revenue,
        unit: item.unit
      }));

      const paymentMethodSummary = activeBills.reduce((acc, bill) => {
        acc[bill.payment_mode] = (acc[bill.payment_mode] || 0) + bill.total_amount;
        return acc;
      }, {} as Record<string, number>);

      const paymentsForExport = Object.entries(paymentMethodSummary).map(([method, amount]) => ({
        payment_method: method.toUpperCase(),
        total_amount: amount,
        transaction_count: activeBills.filter(b => b.payment_mode === method).length,
        percentage: totalSales > 0 ? ((amount / totalSales) * 100) : 0
      }));

      const profitLossForExport = {
        totalSales,
        totalCOGS,
        grossProfit,
        totalExpenses,
        netProfit,
        totalPurchases,
        totalPurchasePayments,
        supplierOutstanding,
        netCashFlow
      };

      const dateRangeText = dateRange === 'custom'
        ? `${customStartDate} to ${customEndDate}`
        : dateRange.charAt(0).toUpperCase() + dateRange.slice(1);

      exportAllReportsToExcel({
        bills: billsForExport,
        items: itemsForExport,
        payments: paymentsForExport,
        profitLoss: profitLossForExport,
        dateRange: dateRangeText,
        branchName: isAllBranchesView ? undefined : (activeBranch?.name || undefined),
      });

      toast({
        title: "Success",
        description: "All reports exported to Excel successfully!",
      });
    } catch (error) {
      console.error('Error exporting Excel:', error);
      toast({
        title: "Error",
        description: "Failed to export Excel file",
        variant: "destructive",
      });
    }
  };

  const handleExportAllPDF = () => {
    try {
      const billsForExport = activeBills.map(bill => ({
        bill_no: bill.bill_no,
        date: format(new Date(bill.date), 'MMM dd, yyyy'),
        time: format(new Date(bill.created_at), 'hh:mm a'),
        total_amount: bill.total_amount,
        discount: bill.discount,
        payment_mode: bill.payment_mode.toUpperCase(),
        items_count: bill.bill_items?.length || 0
      }));

      const itemsForExport = itemReports.map(item => ({
        item_name: item.item_name,
        category: item.category,
        total_quantity: item.total_quantity,
        total_revenue: item.total_revenue,
        unit: item.unit
      }));

      const paymentMethodSummary = activeBills.reduce((acc, bill) => {
        acc[bill.payment_mode] = (acc[bill.payment_mode] || 0) + bill.total_amount;
        return acc;
      }, {} as Record<string, number>);

      const paymentsForExport = Object.entries(paymentMethodSummary).map(([method, amount]) => ({
        payment_method: method.toUpperCase(),
        total_amount: amount,
        transaction_count: activeBills.filter(b => b.payment_mode === method).length,
        percentage: totalSales > 0 ? ((amount / totalSales) * 100) : 0
      }));

      const profitLossForExport = {
        totalSales,
        totalCOGS,
        grossProfit,
        totalExpenses,
        netProfit,
        totalPurchases,
        totalPurchasePayments,
        supplierOutstanding,
        netCashFlow
      };

      const dateRangeText = dateRange === 'custom'
        ? `${customStartDate} to ${customEndDate}`
        : dateRange.charAt(0).toUpperCase() + dateRange.slice(1);

      exportAllReportsToPDF({
        bills: billsForExport,
        items: itemsForExport,
        payments: paymentsForExport,
        profitLoss: profitLossForExport,
        dateRange: dateRangeText,
        branchName: isAllBranchesView ? undefined : (activeBranch?.name || undefined),
      });

      toast({
        title: "Success",
        description: "All reports exported to PDF successfully!",
      });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast({
        title: "Error",
        description: "Failed to export PDF file",
        variant: "destructive",
      });
    }
  };

  const handleExportTallyXML = () => {
    try {
      if (activeBills.length === 0) {
        toast({
          title: "No Bills to Export",
          description: "No sales bills found in the selected period.",
          variant: "destructive"
        });
        return;
      }
      exportSalesToTallyXML(activeBills, {
        companyName: billSettings.shopName || activeBranch?.name || 'ZenPOS Restaurant',
        branchName: isAllBranchesView ? undefined : (activeBranch?.name || undefined),
      });
      toast({
        title: "Tally XML Exported",
        description: `Successfully exported ${activeBills.length} sales vouchers for Tally.`,
      });
    } catch (error: any) {
      console.error('Error exporting Tally XML:', error);
      toast({
        title: "Export Failed",
        description: error?.message || "Failed to generate Tally XML file",
        variant: "destructive",
      });
    }
  };

  // Sum payment method amounts from payment_details (supports split payments)
  const paymentMethodSummary = activeBills.reduce((acc, bill) => {
    // If payment_details exists and has entries, use those (split payments)
    if (bill.payment_details && typeof bill.payment_details === 'object' && Object.keys(bill.payment_details).length > 0) {
      Object.entries(bill.payment_details).forEach(([method, amount]) => {
        const methodName = method.toLowerCase();
        acc[methodName] = (acc[methodName] || 0) + (Number(amount) || 0);
      });
    } else {
      // Fallback to primary payment_mode for older bills without split details
      acc[bill.payment_mode] = (acc[bill.payment_mode] || 0) + bill.total_amount;
    }
    return acc;
  }, {} as Record<string, number>);

  // Permission check is now handled by ProtectedRoute, so we don't need a redundant check here

  return (
    <div className="page-shell p-3 sm:p-4 space-y-4 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-primary to-primary/80 rounded-xl flex items-center justify-center shadow-md shadow-primary/20">
            <BarChart3 className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">{t('nav.reports')}</h1>
            <p className="text-[10px] sm:text-xs text-muted-foreground">{t('reports.title')}</p>
          </div>
        </div>
        <div className="flex flex-row flex-wrap gap-2">
          <Button onClick={() => setZReportOpen(true)} variant="default" size="sm" className="text-xs h-8 rounded-lg mr-2 font-bold bg-primary text-white">
            Z-Report
          </Button>
          <Button onClick={handleExportAllExcel} variant="outline" size="sm" className="text-xs h-8 rounded-lg">
            <FileSpreadsheet className="w-3 h-3 mr-1" />
            Excel
          </Button>
          <Button onClick={handleExportAllPDF} variant="outline" size="sm" className="text-xs h-8 rounded-lg">
            <Download className="w-3 h-3 mr-1" />
            PDF
          </Button>
          <Button onClick={handleExportTallyXML} variant="outline" size="sm" className="text-xs h-8 rounded-lg border-blue-200 hover:bg-blue-50 dark:border-blue-900/40 dark:hover:bg-blue-950/20">
            <FileCode className="w-3 h-3 mr-1 text-blue-600 dark:text-blue-400" />
            Tally XML
          </Button>
          <button
            type="button"
            onClick={() => {
              const headers = ['Invoice No','Date','Customer','GSTIN','Taxable Value','CGST%','CGST Amt','SGST%','SGST Amt','IGST%','IGST Amt','Total','HSN','Status'];
              const rows = (bills || []).map((bill: any) => [
                bill.bill_no || bill.id?.slice(-6).toUpperCase(),
                bill.date || bill.created_at?.split('T')[0],
                bill.customer_name || 'Consumer',
                bill.customer_gstin || '',
                (Number(bill.subtotal || bill.total_amount) - Number(bill.tax || 0)).toFixed(2),
                '9', // CGST rate
                (Number(bill.tax || 0) / 2).toFixed(2),
                '9', // SGST rate
                (Number(bill.tax || 0) / 2).toFixed(2),
                '0','0',
                Number(bill.total_amount || 0).toFixed(2),
                bill.hsn_code || '',
                bill.is_deleted ? 'Cancelled' : 'Active',
              ]);
              const csvContent = [headers, ...rows].map(r => r.map((v: unknown) => {
                let c = String(v ?? '');
                if (/^[=+\-@\t\r]/.test(c)) c = "'" + c;
                return /[",\n\r]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c;
              }).join(',')).join('\n');
              const blob = new Blob([csvContent], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `GSTR1_${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-medium text-muted-foreground hover:bg-muted transition-colors h-8"
          >
            📄 GSTR-1
          </button>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          type="text"
          placeholder={t('reports.searchBills')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 h-9 text-sm"
        />
      </div>

      {/* Date Filter */}
      <Card className="premium-card p-3 sm:p-4">
        <CardHeader className="p-0 pb-3">
          <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
            <CalendarDays className="w-4 h-4" />
            Date Range
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <Label className="text-xs">{t('common.filter')}</Label>
              <Select value={dateRange} onValueChange={setDateRange}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">Last X Hours</SelectItem>
                  <SelectItem value="today">{t('common.today')}</SelectItem>
                  <SelectItem value="yesterday">{t('common.yesterday')}</SelectItem>
                  <SelectItem value="week">{t('common.thisWeek')}</SelectItem>
                  <SelectItem value="month">{t('common.thisMonth')}</SelectItem>
                  <SelectItem value="year">This Year</SelectItem>
                  <SelectItem value="all">{t('common.all')}</SelectItem>
                  <SelectItem value="custom">{t('common.custom')}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {dateRange === 'hourly' && (
              <div>
                <Label className="text-xs">Hours</Label>
                <Input
                  type="number"
                  value={hourRange}
                  min={1}
                  max={24}
                  onChange={(e) => {
                    const value = Number(e.target.value) || 1;
                    const clamped = Math.max(1, Math.min(24, value));
                    setHourRange(clamped);
                  }}
                  className="h-8 text-xs"
                />
              </div>
            )}

            {dateRange === 'custom' && (
              <>
                <div>
                  <Label className="text-xs">{t('common.from')}</Label>
                  <Input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    max={customEndDate}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-xs">{t('common.to')}</Label>
                  <Input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    min={customStartDate}
                    className="h-8 text-xs"
                  />
                </div>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards - Premium Style */}
      {billFilter === 'processed' && (
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {/* Total Revenue Card */}
          <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
            <div className="flex items-start justify-between mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t('dashboard.revenue')}</p>
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/20 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-500 mb-1">₹{totalSales.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-muted-foreground">For selected period</p>
          </div>

          {/* Unpaid Dues Card */}
          <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
            <div className="flex items-start justify-between mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Unpaid Dues (Khata)</p>
              <div className="w-8 h-8 rounded-lg bg-rose-500/10 dark:bg-rose-500/20 flex items-center justify-center">
                <DollarSign className="w-4 h-4 text-rose-500" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-rose-500 mb-1">₹{unpaidDues.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-muted-foreground">Across all customers</p>
          </div>

          {/* Total Expenses Card */}
          <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
            <div className="flex items-start justify-between mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t('expenses.totalExpenses')}</p>
              <div className="w-8 h-8 rounded-lg bg-rose-500/10 dark:bg-rose-500/20 flex items-center justify-center">
                <TrendingDown className="w-4 h-4 text-rose-500" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-rose-500 mb-1">₹{totalExpenses.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-muted-foreground">For selected period</p>
          </div>

          {/* Net Profit Card */}
          <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
            <div className="flex items-start justify-between mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t('dashboard.profit')}</p>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${profit >= 0 ? 'bg-blue-500/10 dark:bg-blue-500/20' : 'bg-rose-500/10 dark:bg-rose-500/20'}`}>
                <DollarSign className={`w-4 h-4 ${profit >= 0 ? 'text-blue-500' : 'text-rose-500'}`} />
              </div>
            </div>
            <p className={`text-2xl sm:text-3xl font-bold mb-1 ${profit >= 0 ? 'text-blue-500' : 'text-rose-500'}`}>₹{Math.abs(profit).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
            <p className="text-xs text-muted-foreground">{totalSales > 0 ? `${((profit / totalSales) * 100).toFixed(1)}% margin` : '0% margin'}</p>
          </div>

          {/* Total Bills Card */}
          <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
            <div className="flex items-start justify-between mb-3">
              <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{t('reports.totalBills')}</p>
              <div className="w-8 h-8 rounded-lg bg-violet-500/10 dark:bg-violet-500/20 flex items-center justify-center">
                <Receipt className="w-4 h-4 text-violet-500" />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-foreground mb-1">{activeBills.length}</p>
            <p className="text-xs text-muted-foreground">Avg: ₹{activeBills.length > 0 ? Math.round(totalSales / activeBills.length).toLocaleString('en-IN') : 0}</p>
          </div>

          {/* Estimated Net Operating Profit */}
          <Card className="border-border bg-card rounded-2xl shadow-lg dark:shadow-none">
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-1">
                <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">Est. Net Operating Profit</div>
                <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">Today</span>
              </div>
              <div className={`text-2xl sm:text-3xl font-bold mb-1 mt-2 ${
                (totalSales - totalExpenses) >= 0 ? 'text-green-500 dark:text-green-400' : 'text-rose-500'
              }`}>
                ₹{Math.abs(totalSales - totalExpenses).toLocaleString('en-IN')}
                {(totalSales - totalExpenses) < 0 && <span className="text-sm ml-1">loss</span>}
              </div>
              <div className="text-[10px] text-muted-foreground mt-0.5">
                Revenue ₹{totalSales.toLocaleString('en-IN')} − Expenses ₹{totalExpenses.toLocaleString('en-IN')}
              </div>
              {totalSales > 0 && (
                <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                  <div
                    className={`h-full rounded-full ${totalSales - totalExpenses >= 0 ? 'bg-green-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.min(100, Math.max(0, ((totalSales - totalExpenses) / totalSales) * 100)).toFixed(1)}%` }}
                  />
                </div>
              )}
              <div className="text-[10px] text-muted-foreground mt-1">
                {totalSales > 0 ? `${Math.round(((totalSales - totalExpenses) / totalSales) * 100)}% net margin` : 'No sales yet'}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Order Type Summary - Dine In vs Parcel */}
      {billFilter === 'processed' && (() => {
        const dineInBills = activeBills.filter((b: any) => !b.order_type || b.order_type === 'dine_in');
        const parcelBills = activeBills.filter((b: any) => b.order_type === 'parcel');
        const dineInTotal = dineInBills.reduce((sum, b) => sum + b.total_amount, 0);
        const parcelTotal = parcelBills.reduce((sum, b) => sum + b.total_amount, 0);
        const hasParcelOrDineIn = parcelBills.length > 0 || dineInBills.some((b: any) => b.order_type === 'dine_in');
        
        if (!hasParcelOrDineIn) return null;
        
        return (
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
              <div className="flex items-start justify-between mb-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">🍽️ Dine In</p>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-foreground mb-0.5">₹{dineInTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
              <p className="text-xs text-muted-foreground">{dineInBills.length} bills • Avg ₹{dineInBills.length > 0 ? Math.round(dineInTotal / dineInBills.length).toLocaleString('en-IN') : 0}</p>
            </div>
            <div className="bg-card rounded-2xl p-4 shadow-lg dark:shadow-none border border-border">
              <div className="flex items-start justify-between mb-2">
                <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">📦 Parcel</p>
              </div>
              <p className="text-xl sm:text-2xl font-bold text-foreground mb-0.5">₹{parcelTotal.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
              <p className="text-xs text-muted-foreground">{parcelBills.length} bills • Avg ₹{parcelBills.length > 0 ? Math.round(parcelTotal / parcelBills.length).toLocaleString('en-IN') : 0}</p>
            </div>
          </div>
        );
      })()}

      {/* Detailed Reports */}
      <Tabs defaultValue="bills" className="w-full">
        <div className="overflow-x-auto">
          <TabsList className="grid w-full grid-cols-12 min-w-[980px] h-10">
            <TabsTrigger value="bills" className="text-sm font-medium">Bills</TabsTrigger>
            <TabsTrigger value="items" disabled={billFilter === 'deleted'} className="text-sm font-medium">Items</TabsTrigger>
            <TabsTrigger value="payments" disabled={billFilter === 'deleted'} className="text-sm font-medium">Payments</TabsTrigger>
            <TabsTrigger value="profit" disabled={billFilter === 'deleted'} className="text-sm font-medium">P&L</TabsTrigger>
            <TabsTrigger value="gst" disabled={billFilter === 'deleted'} className="text-sm font-medium">GST</TabsTrigger>
            <TabsTrigger value="channels" disabled={billFilter === 'deleted'} className="text-sm font-medium">Channels</TabsTrigger>
            <TabsTrigger value="staff" disabled={billFilter === 'deleted'} className="text-sm font-medium">Staff</TabsTrigger>
            <TabsTrigger value="tables" disabled={billFilter === 'deleted'} className="text-sm font-medium">Tables</TabsTrigger>
            <TabsTrigger value="menu_matrix" disabled={billFilter === 'deleted'} className="text-sm font-medium">Menu Matrix</TabsTrigger>
            <TabsTrigger value="food_cost" className="text-sm font-medium">Food Cost</TabsTrigger>
            <TabsTrigger value="shifts" className="text-sm font-medium">Shifts</TabsTrigger>
            <TabsTrigger value="live_orders" className="text-sm font-medium">Live Orders</TabsTrigger>
            <TabsTrigger value="cash_register" className="text-sm font-medium">Cash Register</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="food_cost" className="mt-4">
          <RecipeCostReport />
        </TabsContent>

        <TabsContent value="live_orders" className="mt-4"><RemoteOrderStatusBoard /></TabsContent>
        <TabsContent value="cash_register" className="mt-4"><CashRegisterLive /></TabsContent>
        <TabsContent value="shifts" className="mt-4">
          <ShiftsTabContent adminId={adminId} operatingBranchId={isAllBranchesView ? null : branchFilterId} />
        </TabsContent>

        <TabsContent value="menu_matrix" className="mt-4">
          <MenuEngineeringMatrix lines={menuSaleLines} />
        </TabsContent>

        <TabsContent value="bills" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3">
                <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                  <Receipt className="w-4 h-4" />
                  Bill-wise Report
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  {/* Order Type filter */}
                  
                    <div className="flex items-center gap-1 p-0.5 rounded-md bg-muted">
                      <Button
                        size="sm"
                        variant={orderTypeFilter === 'all' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => setOrderTypeFilter('all')}
                      >All</Button>
                      <Button
                        size="sm"
                        variant={orderTypeFilter === 'dine_in' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => setOrderTypeFilter('dine_in')}
                      >🍽️ Dine In</Button>
                      <Button
                        size="sm"
                        variant={orderTypeFilter === 'parcel' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => setOrderTypeFilter('parcel')}
                      >📦 Parcel</Button>
                      <Button
                        size="sm"
                        variant={orderTypeFilter === 'online' ? 'default' : 'ghost'}
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => setOrderTypeFilter('online')}
                      >🌐 Web Orders</Button>
                    </div>
                  <div className="flex items-center gap-2">
                    <Label className="text-xs">{t('common.filter')}:</Label>
                    <Select value={billFilter} onValueChange={setBillFilter}>
                      <SelectTrigger className="w-28 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="processed">{t('reports.processed')}</SelectItem>
                        <SelectItem value="deleted">{t('reports.cancelled')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-xs">{t('common.loading')}</div>
              ) : (
                <div className="space-y-3">
                  {bills
                    .filter(bill => {
                      // Order type filter (Dine In / Parcel / All)
                      if (orderTypeFilter !== 'all') {
                        const ot = (bill as any).order_type || 'dine_in';
                        if (ot !== orderTypeFilter) return false;
                      }
                      if (!searchQuery.trim()) return true;
                      const query = searchQuery.toLowerCase();
                      return (
                        bill.bill_no.toLowerCase().includes(query) ||
                        bill.payment_mode.toLowerCase().includes(query) ||
                        bill.total_amount.toString().includes(query) ||
                        format(new Date(bill.date), 'MMM dd, yyyy').toLowerCase().includes(query) ||
                        bill.bill_items?.some(item => item.items?.name?.toLowerCase().includes(query))
                      );
                    })
                    .map((bill) => (
                      <div
                        key={bill.id}
                        className={`flex items-center justify-between p-3 rounded-lg ${billFilter === 'deleted'
                          ? 'bg-destructive/10 border border-destructive/20'
                          : 'bg-muted/50'
                          }`}
                      >
                        <div className="flex-1 min-w-0 mr-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-sm">{bill.bill_no}</h3>
                            {isAllBranchesView && (
                              <Badge className="bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 text-[10px] px-2 py-0.5 font-semibold border border-indigo-200 dark:border-indigo-800">
                                🏢 {((bill as any).branch_id && branchMap.get((bill as any).branch_id)) || 'Main Branch'}
                              </Badge>
                            )}
                            {(bill as any).table_no && (
                              <Badge className="bg-purple-100 text-purple-700 text-[10px] px-1.5">
                                {(bill as any).table_no}
                              </Badge>
                            )}
                            {(bill as any).order_type === 'parcel' && (
                              <Badge className="bg-amber-100 text-amber-700 text-[10px] px-1.5">
                                📦 Parcel
                              </Badge>
                            )}
                            {bill.is_deleted && (
                              <Badge variant="destructive" className="text-xs">
                                Deleted
                              </Badge>
                            )}
                            {bill.is_archived && <Badge variant="secondary" className="text-xs">Archived · read only</Badge>}
                          </div>
                          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                            <span>{format(new Date(bill.date), 'MMM dd, yyyy')}</span>
                            <span>{format(new Date(bill.created_at), 'hh:mm a')}</span>
                            <span>{bill.payment_mode.toUpperCase()} • {bill.bill_items?.length || 0} items</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <div className="text-right">
                            <p className="font-semibold text-sm text-primary whitespace-nowrap">₹{bill.total_amount.toFixed(2)}</p>
                            {bill.discount > 0 && (
                              <p className="text-xs text-success whitespace-nowrap">-₹{bill.discount.toFixed(2)}</p>
                            )}
                          </div>
                          <div className="flex gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedBill(bill)}
                              className="h-7 w-7 p-0 flex-shrink-0"
                              title="View Details"
                            >
                              <Eye className="w-3 h-3" />
                            </Button>
                            {billFilter === 'processed' && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => quickPrintBill(bill)}
                                className="h-7 w-7 p-0 flex-shrink-0 text-blue-600 hover:text-blue-700 hover:bg-blue-50"
                                title="Quick Print"
                              >
                                <Printer className="w-3 h-3" />
                              </Button>
                            )}
                            {canMutateHistoricalBill(bill) && (billFilter === 'processed' ? (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDeleteClick(bill.id)}
                                className="h-7 w-7 p-0 flex-shrink-0 text-red-600 hover:text-red-700 hover:bg-red-50"
                                title="Delete"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleRestoreClick(bill.id)}
                                className="h-7 w-7 p-0 flex-shrink-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                                title="Restore"
                              >
                                <Edit className="w-3 h-3" />
                              </Button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  {bills.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-xs">
                      No {billFilter} bills found for selected period
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="items" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-lg">
                <span className="flex items-center gap-2">
                  <Package className="w-4 h-4" />
                  Item-wise Sales Report
                </span>
                <div className="flex gap-1">
                  <Button
                    variant={itemSortBy === 'amount' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setItemSortBy('amount')}
                    className="text-xs h-7 px-2"
                  >
                    By Amount
                  </Button>
                  <Button
                    variant={itemSortBy === 'quantity' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setItemSortBy('quantity')}
                    className="text-xs h-7 px-2"
                  >
                    By Qty
                  </Button>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-xs">Loading...</div>
              ) : (
                <div className="space-y-3">
                  {itemReports
                    .filter(item => {
                      if (!searchQuery.trim()) return true;
                      const query = searchQuery.toLowerCase();
                      return (
                        item.item_name.toLowerCase().includes(query) ||
                        item.category.toLowerCase().includes(query)
                      );
                    })
                    .sort((a, b) => {
                      if (itemSortBy === 'amount') {
                        return b.total_revenue - a.total_revenue;
                      }
                      return b.total_quantity - a.total_quantity;
                    })
                    .map((item, index) => (
                      <div key={index} className="flex items-center justify-between p-3 sm:p-4 bg-muted/50 rounded-lg">
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-base truncate">{index + 1}.{item.item_name}</h3>
                          <p className="text-sm text-muted-foreground">{item.category}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-base">
                            Qty: {formatQuantityWithUnit(item.total_quantity, item.unit)}
                          </p>
                          <p className="text-sm text-primary font-medium">₹{item.total_revenue.toFixed(2)}</p>
                        </div>
                      </div>
                    ))}
                  {itemReports.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-xs">
                      No item sales data for selected period
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payments" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                <CreditCard className="w-4 h-4" />
                Payment Method Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-center py-8 text-xs">Loading...</div>
              ) : (
                <div className="space-y-3">
                  {Object.entries(paymentMethodSummary)
                    .filter(([method]) => {
                      if (!searchQuery.trim()) return true;
                      return method.toLowerCase().includes(searchQuery.toLowerCase());
                    })
                    .sort(([, amountA], [, amountB]) => amountB - amountA)
                    .map(([method, amount]) => (
                      <div key={method} className="flex items-center justify-between p-3 sm:p-4 bg-muted/50 rounded-lg">
                        <div>
                          <h3 className="font-semibold text-base capitalize">{method}</h3>
                          <p className="text-sm text-muted-foreground">
                            {activeBills.filter(b => {
                              // Count bills that have this method in payment_details
                              if (b.payment_details && typeof b.payment_details === 'object') {
                                return Object.keys(b.payment_details).some(key => key.toLowerCase() === method);
                              }
                              // Fallback to primary payment_mode for older bills
                              return b.payment_mode === method;
                            }).length} transactions
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-base text-primary">₹{amount.toFixed(2)}</p>
                          <p className="text-sm text-muted-foreground">
                            {((amount / totalSales) * 100).toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    ))}
                  {Object.keys(paymentMethodSummary).length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-xs">
                      No payment data for selected period
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="profit" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                <BarChart3 className="w-4 h-4" />
                Profit & Loss Statement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {activeBills.some(b => b.bill_items?.some(bi => !bi.items?.purchase_rate)) && (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 rounded-xl text-xs flex items-start gap-2">
                    <span className="shrink-0 text-sm">⚠️</span>
                    <p>Some sold items in this period do not have a purchase rate configured in your inventory. COGS for those items is calculated as ₹0.00, which may skew the profit margins.</p>
                  </div>
                )}

                {/* Visual P&L Summary */}
                <div className="grid grid-cols-4 gap-3 mb-4">
                  <div className="bg-emerald-50 dark:bg-emerald-950/20 rounded-xl p-3 text-center border border-emerald-200 dark:border-emerald-800/30">
                    <p className="text-lg font-black text-emerald-600">₹{totalSales.toFixed(0)}</p>
                    <p className="text-[10px] text-emerald-600/70 font-medium">Revenue</p>
                  </div>
                  <div className="bg-rose-50 dark:bg-rose-950/20 rounded-xl p-3 text-center border border-rose-200 dark:border-rose-800/30">
                    <p className="text-lg font-black text-rose-600">₹{totalCOGS.toFixed(0)}</p>
                    <p className="text-[10px] text-rose-600/70 font-medium">COGS</p>
                  </div>
                  <div className="bg-amber-50 dark:bg-amber-950/20 rounded-xl p-3 text-center border border-amber-200 dark:border-amber-800/30">
                    <p className="text-lg font-black text-amber-600">₹{totalExpenses.toFixed(0)}</p>
                    <p className="text-[10px] text-amber-600/70 font-medium">Expenses</p>
                  </div>
                  <div className={`${netProfit >= 0 ? 'bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800/30' : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/30'} rounded-xl p-3 text-center border`}>
                    <p className={`text-lg font-black ${netProfit >= 0 ? 'text-blue-600' : 'text-rose-600'}`}>₹{netProfit.toFixed(0)}</p>
                    <p className={`text-[10px] font-medium ${netProfit >= 0 ? 'text-blue-600/70' : 'text-rose-600/70'}`}>Net Profit</p>
                  </div>
                </div>

                {/* Profit Waterfall Bar */}
                {totalSales > 0 && (
                  <div className="mb-4 bg-muted/30 rounded-xl p-3 border">
                    <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-2">Profit Waterfall</p>
                    <div className="flex h-6 rounded-lg overflow-hidden">
                      {totalCOGS > 0 && (
                        <div className="bg-rose-400 flex items-center justify-center" style={{ width: `${(totalCOGS / totalSales * 100).toFixed(1)}%` }}>
                          <span className="text-[8px] text-white font-bold">{(totalCOGS / totalSales * 100).toFixed(0)}%</span>
                        </div>
                      )}
                      {totalExpenses > 0 && (
                        <div className="bg-amber-400 flex items-center justify-center" style={{ width: `${(totalExpenses / totalSales * 100).toFixed(1)}%` }}>
                          <span className="text-[8px] text-white font-bold">{(totalExpenses / totalSales * 100).toFixed(0)}%</span>
                        </div>
                      )}
                      {netProfit > 0 && (
                        <div className="bg-emerald-500 flex items-center justify-center" style={{ width: `${(netProfit / totalSales * 100).toFixed(1)}%` }}>
                          <span className="text-[8px] text-white font-bold">{(netProfit / totalSales * 100).toFixed(0)}%</span>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-1.5 text-[9px] text-muted-foreground">
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-rose-400" /> COGS</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-400" /> Expenses</span>
                      <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-emerald-500" /> Profit</span>
                    </div>
                  </div>
                )}

                {/* Expense Category Breakdown */}
                {(() => {
                  const expenseByCat = new Map<string, number>();
                  expenses.forEach(e => {
                    const cat = (e as any).category || 'Other';
                    expenseByCat.set(cat, (expenseByCat.get(cat) || 0) + Number((e as any).amount || 0));
                  });
                  const sorted = [...expenseByCat.entries()].sort(([,a], [,b]) => b - a);
                  if (sorted.length === 0) return null;
                  const maxExp = sorted[0]?.[1] || 1;
                  return (
                    <div className="mb-4 bg-muted/30 rounded-xl p-3 border">
                      <p className="text-[10px] font-semibold text-muted-foreground uppercase mb-2">Expense Breakdown</p>
                      <div className="space-y-1.5">
                        {sorted.slice(0, 5).map(([cat, amount]) => (
                          <div key={cat} className="flex items-center gap-2">
                            <span className="text-xs w-24 truncate text-muted-foreground">{cat}</span>
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                              <div className="h-full bg-amber-500 rounded-full" style={{ width: `${(amount / maxExp) * 100}%` }} />
                            </div>
                            <span className="text-xs font-semibold w-16 text-right">₹{amount.toFixed(0)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Accrual P&L */}
                  <div className="bg-muted/40 rounded-2xl p-4 border border-border space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-1">Accrual Basis (Sales COGS-based)</h3>
                      <p className="text-[10px] text-muted-foreground">Measures the real profitability of items sold during this period.</p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Total Sales (Revenue)</span>
                        <span className="font-semibold text-foreground">₹{totalSales.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Cost of Goods Sold (COGS)</span>
                        <span className="font-semibold text-rose-500">-₹{totalCOGS.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 border-b border-muted">
                        <span className="font-bold text-foreground">Gross Profit</span>
                        <span className="font-bold text-emerald-500">
                          ₹{grossProfit.toFixed(2)}
                          <span className="text-[10px] font-normal text-muted-foreground ml-1.5">
                            ({totalSales > 0 ? ((grossProfit / totalSales) * 100).toFixed(1) : '0.0'}% margin)
                          </span>
                        </span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Operating Expenses</span>
                        <span className="font-semibold text-rose-500">-₹{totalExpenses.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Stock Purchases (Invoiced)</span>
                        <span className="font-semibold text-slate-600 dark:text-slate-400">₹{totalPurchases.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Supplier Outstanding Balance</span>
                        <span className={`font-semibold ${supplierOutstanding > 0 ? 'text-amber-500' : 'text-slate-600'}`}>₹{supplierOutstanding.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center pt-2 text-sm font-black">
                        <span className="text-foreground">Net Profit (COGS-based)</span>
                        <span className={netProfit >= 0 ? 'text-emerald-500 font-black' : 'text-rose-500 font-black'}>
                          ₹{netProfit.toFixed(2)}
                          <span className="text-[11px] font-normal text-muted-foreground ml-2">
                            ({totalSales > 0 ? ((netProfit / totalSales) * 100).toFixed(1) : '0.0'}% margin)
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cash Flow P&L */}
                  <div className="bg-muted/40 rounded-2xl p-4 border border-border space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider mb-1">Cash Basis (Cash Flow)</h3>
                      <p className="text-[10px] text-muted-foreground">Measures cash inflows and outflows during this period.</p>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Total Inflow (Sales)</span>
                        <span className="font-semibold text-foreground">₹{totalSales.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Stock Purchases (Cash spent)</span>
                        <span className="font-semibold text-rose-500">-₹{totalPurchasePayments.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Operating Expenses</span>
                        <span className="font-semibold text-rose-500">-₹{totalExpenses.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1 border-b border-muted">
                        <span className="text-muted-foreground">Supplier Outstanding Balance</span>
                        <span className={`font-semibold ${supplierOutstanding > 0 ? 'text-amber-500' : 'text-slate-600'}`}>₹{supplierOutstanding.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between items-center pt-5 text-sm font-black">
                        <span className="text-foreground">Net Cash Flow</span>
                        <span className={netCashFlow >= 0 ? 'text-blue-500 font-black' : 'text-rose-500 font-black'}>
                          ₹{netCashFlow.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* GST Reports Tab */}
        <TabsContent value="gst" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm sm:text-base">
                <Receipt className="w-4 h-4" />
                GST Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                // Compute GST data from bills
                const gstBills = bills.filter((b: any) => b.total_tax > 0);
                if (gstBills.length === 0) {
                  return (
                    <div className="text-center py-8 text-muted-foreground">
                      <p className="text-sm">No GST bills found in selected period</p>
                      <p className="text-xs mt-1">Enable GST in Settings and create bills to see tax reports</p>
                    </div>
                  );
                }

                // Tax summary by rate
                const rateMap: Record<string, { taxable: number; cgst: number; sgst: number; cess: number; total: number; count: number }> = {};
                // HSN summary
                const hsnMap: Record<string, { description: string; taxable: number; tax: number; count: number }> = {};
                // B2B vs B2C
                let b2bCount = 0, b2bTotal = 0, b2cCount = 0, b2cTotal = 0;
                let totalTaxCollected = 0;

                gstBills.forEach((bill: any) => {
                  totalTaxCollected += bill.total_tax || 0;
                  if (bill.customer_gstin) {
                    b2bCount++; b2bTotal += bill.total_amount || 0;
                  } else {
                    b2cCount++; b2cTotal += bill.total_amount || 0;
                  }
                  try {
                    const summary = bill.tax_summary ? (typeof bill.tax_summary === 'string' ? JSON.parse(bill.tax_summary) : bill.tax_summary) : null;
                    const rawEntries = summary?.entries || [];
                    const taxEntries = rawEntries.length > 0 ? rawEntries : (() => {
                      if (summary && typeof summary === 'object') {
                        return Object.keys(summary).filter((k: string) => !isNaN(parseFloat(k))).map((rate: string) => ({
                          taxName: summary[rate].taxName || `GST ${rate}%`,
                          taxRate: parseFloat(rate),
                          taxableAmount: summary[rate].taxable || 0,
                          cgst: summary[rate].cgst || 0,
                          sgst: summary[rate].sgst || 0,
                          cess: summary[rate].cess || 0,
                          hsnCode: summary[rate].hsnCode || ''
                        }));
                      }
                      return [];
                    })();
                    if (taxEntries.length > 0) {
                      taxEntries.forEach((entry: any) => {
                        const rate = String(entry.taxRate || 0);
                        if (!rateMap[rate]) rateMap[rate] = { taxable: 0, cgst: 0, sgst: 0, cess: 0, total: 0, count: 0 };
                        rateMap[rate].taxable += entry.taxableAmount || 0;
                        rateMap[rate].cgst += entry.cgst || 0;
                        rateMap[rate].sgst += entry.sgst || 0;
                        rateMap[rate].cess += entry.cess || 0;
                        rateMap[rate].total += (entry.cgst || 0) + (entry.sgst || 0) + (entry.cess || 0);
                        rateMap[rate].count++;
                      });
                      taxEntries.forEach((entry: any) => {
                        const hsn = entry.hsnCode || 'N/A';
                        if (!hsnMap[hsn]) hsnMap[hsn] = { description: entry.taxName || '', taxable: 0, tax: 0, count: 0 };
                        hsnMap[hsn].taxable += entry.taxableAmount || 0;
                        hsnMap[hsn].tax += (entry.cgst || 0) + (entry.sgst || 0) + (entry.cess || 0);
                        hsnMap[hsn].count++;
                      });
                    }
                  } catch { }
                });

                const exportGSTR1 = () => {
                  let csv = 'GSTIN,Invoice No,Date,Total Amount,Taxable Value,CGST,SGST,Total Tax,Customer GSTIN\n';
                  const cell = (v: any) => { const s = String(v ?? ''); const n = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[",\n\r]/.test(n) ? `"${n.replace(/"/g, '""')}"` : n; };
                  gstBills.forEach((bill: any) => {
                    const taxSummary = bill.tax_summary ? (typeof bill.tax_summary === 'string' ? JSON.parse(bill.tax_summary) : bill.tax_summary) : {};
                    const totalTaxable = taxSummary.totalTaxableValue || (bill.total_amount - (bill.total_tax || 0));
                    const halfTax = (bill.total_tax || 0) / 2;
                    csv += `${cell(bill.gstin)},${cell(bill.bill_no)},${cell(bill.date)},${bill.total_amount},${totalTaxable.toFixed(2)},${halfTax.toFixed(2)},${halfTax.toFixed(2)},${bill.total_tax || 0},${cell(bill.customer_gstin)}\n`;
                  });
                  const blob = new Blob([csv], { type: 'text/csv' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url; a.download = `GSTR1_${new Date().toISOString().split('T')[0]}.csv`;
                  a.click(); URL.revokeObjectURL(url);
                };

                return (
                  <div className="space-y-6">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3 text-center">
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Tax Collected</p>
                        <p className="text-lg font-black text-amber-900 dark:text-amber-200">₹{totalTaxCollected.toFixed(2)}</p>
                      </div>
                      <div className="bg-blue-50 dark:bg-blue-950/30 rounded-lg p-3 text-center">
                        <p className="text-[10px] font-bold text-blue-600 uppercase tracking-wider">GST Bills</p>
                        <p className="text-lg font-black text-blue-900 dark:text-blue-200">{gstBills.length}</p>
                      </div>
                      <div className="bg-green-50 dark:bg-green-950/30 rounded-lg p-3 text-center">
                        <p className="text-[10px] font-bold text-green-600 uppercase tracking-wider">B2B Bills</p>
                        <p className="text-lg font-black text-green-900 dark:text-green-200">{b2bCount}</p>
                      </div>
                    </div>

                    {/* Tax by Rate */}
                    {Object.keys(rateMap).length > 0 && (
                      <div>
                        <h4 className="font-semibold text-sm mb-2">Tax Summary by Rate</h4>
                        <div className="rounded-lg border overflow-hidden">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-muted/50">
                                <th className="text-left p-2 font-semibold">Rate</th>
                                <th className="text-right p-2 font-semibold">Taxable</th>
                                <th className="text-right p-2 font-semibold">CGST</th>
                                <th className="text-right p-2 font-semibold">SGST</th>
                                <th className="text-right p-2 font-semibold">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(rateMap).sort(([a], [b]) => parseFloat(a) - parseFloat(b)).map(([rate, data]) => (
                                <tr key={rate} className="border-t">
                                  <td className="p-2 font-medium">{rate}%</td>
                                  <td className="p-2 text-right">₹{data.taxable.toFixed(2)}</td>
                                  <td className="p-2 text-right">₹{data.cgst.toFixed(2)}</td>
                                  <td className="p-2 text-right">₹{data.sgst.toFixed(2)}</td>
                                  <td className="p-2 text-right font-semibold">₹{data.total.toFixed(2)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* HSN Summary */}
                    {Object.keys(hsnMap).length > 0 && (
                      <div>
                        <h4 className="font-semibold text-sm mb-2">HSN-wise Summary</h4>
                        <div className="rounded-lg border overflow-hidden">
                          <table className="w-full text-xs">
                            <thead>
                              <tr className="bg-muted/50">
                                <th className="text-left p-2 font-semibold">HSN</th>
                                <th className="text-right p-2 font-semibold">Taxable</th>
                                <th className="text-right p-2 font-semibold">Tax</th>
                                <th className="text-right p-2 font-semibold">Count</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(hsnMap).map(([hsn, data]) => (
                                <tr key={hsn} className="border-t">
                                  <td className="p-2 font-mono font-medium">{hsn}</td>
                                  <td className="p-2 text-right">₹{data.taxable.toFixed(2)}</td>
                                  <td className="p-2 text-right">₹{data.tax.toFixed(2)}</td>
                                  <td className="p-2 text-right">{data.count}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* B2B vs B2C */}
                    <div>
                      <h4 className="font-semibold text-sm mb-2">B2B vs B2C</h4>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-indigo-50 dark:bg-indigo-950/30 rounded-lg p-3">
                          <p className="text-[10px] font-bold text-indigo-600 uppercase">B2B (With GSTIN)</p>
                          <p className="text-base font-bold text-indigo-900 dark:text-indigo-200">{b2bCount} bills</p>
                          <p className="text-xs text-indigo-600">₹{b2bTotal.toFixed(0)}</p>
                        </div>
                        <div className="bg-purple-50 dark:bg-purple-950/30 rounded-lg p-3">
                          <p className="text-[10px] font-bold text-purple-600 uppercase">B2C (Without GSTIN)</p>
                          <p className="text-base font-bold text-purple-900 dark:text-purple-200">{b2cCount} bills</p>
                          <p className="text-xs text-purple-600">₹{b2cTotal.toFixed(0)}</p>
                        </div>
                      </div>
                    </div>

                    {/* GSTR-1 Export */}
                    <div className="border-t pt-4">
                      <Button onClick={exportGSTR1} variant="outline" className="w-full gap-2">
                        <Download className="w-4 h-4" />
                        Export GSTR-1 (CSV)
                      </Button>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="channels" className="mt-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Statistics Cards */}
            <div className="lg:col-span-2 space-y-4">
              {channelData.map((channel) => (
                <Card key={channel.channelId} className={cn(
                  "border-2 transition-all duration-200 hover:shadow-md",
                  channel.channelId === 'zomato' && "hover:border-red-500/30 border-red-500/10",
                  channel.channelId === 'swiggy' && "hover:border-orange-500/30 border-orange-500/10",
                  channel.channelId === 'store' && "hover:border-blue-500/30 border-blue-500/10"
                )}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex justify-between items-center text-base font-bold capitalize">
                      <span>{channel.name}</span>
                      <Badge variant="outline" className={cn(
                        "text-[10px] font-semibold px-2 py-0.5",
                        channel.channelId === 'store' && "bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/20 dark:text-blue-400 dark:border-blue-800",
                        channel.channelId === 'zomato' && "bg-red-50 border-red-200 text-red-700 dark:bg-red-950/20 dark:text-red-400 dark:border-red-800",
                        channel.channelId === 'swiggy' && "bg-orange-50 border-orange-200 text-orange-700 dark:bg-orange-950/20 dark:text-orange-400 dark:border-orange-800"
                      )}>
                        {((channel.revenue / (totalChannelSales || 1)) * 100).toFixed(1)}% Share
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="grid grid-cols-3 gap-2 py-2">
                    <div className="bg-muted/30 p-3 rounded-xl">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Revenue</p>
                      <p className="text-lg font-bold text-primary mt-1">₹{channel.revenue.toFixed(2)}</p>
                    </div>
                    <div className="bg-muted/30 p-3 rounded-xl">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Orders</p>
                      <p className="text-lg font-bold text-gray-800 dark:text-white mt-1">{channel.count}</p>
                    </div>
                    <div className="bg-muted/30 p-3 rounded-xl">
                      <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Avg Order Value</p>
                      <p className="text-lg font-bold text-gray-800 dark:text-white mt-1">₹{channel.aov.toFixed(2)}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Recharts Pie Chart Card */}
            <Card className="flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  Sales Contribution
                </CardTitle>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-center items-center py-6 min-h-[250px]">
                {pieChartData.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground text-xs">
                    No sales data available for the selected period
                  </div>
                ) : (
                  <div className="w-full h-full min-h-[200px] flex flex-col items-center justify-center relative">
                    <ResponsiveContainer width="100%" height={180}>
                      <PieChart>
                        <Pie
                          data={pieChartData}
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieChartData.map((entry, idx) => (
                            <Cell key={`cell-${idx}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip 
                          formatter={(value: number) => [`₹${value.toFixed(2)}`, 'Sales']}
                          contentStyle={{ fontSize: '11px', borderRadius: '8px' }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    
                    {/* Legend */}
                    <div className="flex flex-wrap justify-center gap-3 text-xs mt-3">
                      {pieChartData.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 font-medium">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }}></span>
                          <span>{item.name}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Staff/Waiter-wise Sales Tab */}
        <TabsContent value="staff" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                👤 Staff-wise Sales Report
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const activeBills = bills.filter(b => !b.is_deleted);
                const staffMap = new Map<string, { name: string; revenue: number; bills: number; items: number }>();
                
                activeBills.forEach(bill => {
                  const staffId = bill.created_by || 'unknown';
                  const existing = staffMap.get(staffId) || { name: '', revenue: 0, bills: 0, items: 0 };
                  existing.revenue += bill.total_amount || 0;
                  existing.bills += 1;
                  existing.items += (bill.bill_items || []).reduce((sum, bi) => sum + bi.quantity, 0);
                  staffMap.set(staffId, existing);
                });

                // We need to resolve staff names. Since we have created_by UUIDs,
                // let's display them and fetch names async
                const staffData = [...staffMap.entries()]
                  .map(([id, data]) => ({ id, ...data }))
                  .sort((a, b) => b.revenue - a.revenue);

                const totalRevenue = staffData.reduce((s, d) => s + d.revenue, 0);

                if (staffData.length === 0) {
                  return <p className="text-center text-muted-foreground py-8">No bill data for this period</p>;
                }

                return (
                  <div className="space-y-3">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">{staffData.length}</p>
                        <p className="text-[10px] text-muted-foreground">Active Staff</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">₹{totalRevenue.toFixed(0)}</p>
                        <p className="text-[10px] text-muted-foreground">Total Revenue</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">{activeBills.length}</p>
                        <p className="text-[10px] text-muted-foreground">Total Bills</p>
                      </div>
                    </div>

                    {/* Staff Table */}
                    <div className="border rounded-lg overflow-x-auto -mx-1 px-1">
                      <table className="w-full min-w-[640px] text-sm">

                        <thead>
                          <tr className="bg-muted/50 border-b">
                            <th className="text-left px-3 py-2 text-xs font-medium">#</th>
                            <th className="text-left px-3 py-2 text-xs font-medium">Staff</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Bills</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Items Sold</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Revenue</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Avg/Bill</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {staffData.map((staff, idx) => (
                            <StaffRow key={staff.id} staff={staff} idx={idx} totalRevenue={totalRevenue} adminId={adminId} />
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <WaiterPerformance bills={bills as any} />
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Table-wise Analytics Tab */}
        <TabsContent value="tables" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                🪑 Table-wise Analytics
              </CardTitle>
            </CardHeader>
            <CardContent>
              {(() => {
                const activeBills = bills.filter(b => !b.is_deleted && b.table_no);
                const tableMap = new Map<string, { revenue: number; bills: number; items: number; timestamps: string[] }>();
                
                activeBills.forEach(bill => {
                  const tableNo = bill.table_no || 'Unknown';
                  const existing = tableMap.get(tableNo) || { revenue: 0, bills: 0, items: 0, timestamps: [] };
                  existing.revenue += bill.total_amount || 0;
                  existing.bills += 1;
                  existing.items += (bill.bill_items || []).reduce((sum, bi) => sum + bi.quantity, 0);
                  if (bill.created_at) existing.timestamps.push(bill.created_at);
                  tableMap.set(tableNo, existing);
                });

                const tableData = [...tableMap.entries()]
                  .map(([table, data]) => {
                    // Calculate avg gap between orders (turn time estimate)
                    let avgTurnMins = 0;
                    if (data.timestamps.length > 1) {
                      const sorted = data.timestamps.map(t => new Date(t).getTime()).sort((a, b) => a - b);
                      const gaps = sorted.slice(1).map((t, i) => t - sorted[i]);
                      const validGaps = gaps.filter(g => g > 5 * 60 * 1000 && g < 8 * 60 * 60 * 1000); // 5 min to 8 hrs
                      if (validGaps.length > 0) {
                        avgTurnMins = Math.round(validGaps.reduce((a, b) => a + b, 0) / validGaps.length / 60000);
                      }
                    }
                    return { table, ...data, avgTurnMins };
                  })
                  .sort((a, b) => b.revenue - a.revenue);

                const totalRevenue = tableData.reduce((s, d) => s + d.revenue, 0);
                const totalBills = tableData.reduce((s, d) => s + d.bills, 0);
                const billsWithoutTable = bills.filter(b => !b.is_deleted && !b.table_no).length;

                if (tableData.length === 0) {
                  return (
                    <div className="text-center py-8">
                      <p className="text-muted-foreground">No table data for this period</p>
                      <p className="text-xs text-muted-foreground mt-1">Bills need a table number assigned to show here</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-3">
                    {/* Summary Cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">{tableData.length}</p>
                        <p className="text-[10px] text-muted-foreground">Tables Used</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">₹{totalRevenue.toFixed(0)}</p>
                        <p className="text-[10px] text-muted-foreground">Table Revenue</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-primary">₹{totalBills > 0 ? (totalRevenue / totalBills).toFixed(0) : 0}</p>
                        <p className="text-[10px] text-muted-foreground">Avg Per Order</p>
                      </div>
                      <div className="bg-muted/50 rounded-lg p-3 text-center">
                        <p className="text-2xl font-bold text-muted-foreground">{billsWithoutTable}</p>
                        <p className="text-[10px] text-muted-foreground">Parcel / No Table</p>
                      </div>
                    </div>

                    {/* Table Grid */}
                    <div className="border rounded-lg overflow-x-auto -mx-1 px-1">
                      <table className="w-full min-w-[640px] text-sm">

                        <thead>
                          <tr className="bg-muted/50 border-b">
                            <th className="text-left px-3 py-2 text-xs font-medium">Table</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Orders</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Items</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Revenue</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Avg/Order</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Turn Time</th>
                            <th className="text-right px-3 py-2 text-xs font-medium">Share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {tableData.map((row, idx) => (
                            <tr key={row.table} className={`border-b hover:bg-muted/30 ${idx === 0 ? 'bg-amber-50/50 dark:bg-amber-950/10' : ''}`}>
                              <td className="px-3 py-2 font-medium flex items-center gap-1.5">
                                <span className="text-base">🪑</span>
                                {row.table}
                                {idx === 0 && <Badge className="bg-amber-500 text-white text-[8px] px-1 py-0 h-3.5">Top</Badge>}
                              </td>
                              <td className="px-3 py-2 text-right">{row.bills}</td>
                              <td className="px-3 py-2 text-right text-muted-foreground">{row.items}</td>
                              <td className="px-3 py-2 text-right font-semibold text-primary">₹{row.revenue.toFixed(0)}</td>
                              <td className="px-3 py-2 text-right">₹{(row.revenue / row.bills).toFixed(0)}</td>
                              <td className="px-3 py-2 text-right">
                                {row.avgTurnMins > 0 ? (
                                  <span className={`text-xs font-medium ${row.avgTurnMins < 45 ? 'text-green-600' : row.avgTurnMins < 90 ? 'text-blue-600' : 'text-orange-600'}`}>
                                    {row.avgTurnMins}m
                                  </span>
                                ) : (
                                  <span className="text-muted-foreground text-xs">—</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <div className="w-12 h-1.5 bg-muted rounded-full overflow-hidden">
                                    <div className="h-full bg-primary rounded-full" style={{ width: `${totalRevenue > 0 ? (row.revenue / totalRevenue * 100) : 0}%` }} />
                                  </div>
                                  <span className="text-[10px] text-muted-foreground w-8 text-right">{totalRevenue > 0 ? (row.revenue / totalRevenue * 100).toFixed(0) : 0}%</span>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bill Details Dialog */}
      {selectedBill && (
        <Dialog open={!!selectedBill} onOpenChange={() => setSelectedBill(null)}>
          <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-sm sm:text-base hidden">Bill Details</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {/* Header - Shop Name & Logo */}
              <div className="text-center mb-6">
                {settingsToUse?.logoUrl && (
                  <div className="w-[1.5in] h-[1.5in] mx-auto mb-2 flex items-center justify-center">
                    <img src={settingsToUse.logoUrl} alt="Logo" className="max-w-full max-h-full object-contain" />
                  </div>
                )}
                {settingsToUse?.shopName ? (
                  <h2 className="text-xl font-bold uppercase tracking-wide">{settingsToUse.shopName}</h2>
                ) : (
                  <h2 className="text-xl font-bold uppercase tracking-wide">{profile?.hotel_name || 'BISMILLAH'}</h2>
                )}

                {/* Address */}
                {settingsToUse?.address && (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap px-8">{settingsToUse.address}</p>
                )}

                {/* Contact */}
                {settingsToUse?.contactNumber && (
                  <p className="text-sm font-medium mt-1">{settingsToUse.contactNumber}</p>
                )}

                {/* GSTIN */}
                {settingsToUse?.gstin && (
                  <p className="text-xs font-semibold text-indigo-600 mt-1">GSTIN: {settingsToUse.gstin}</p>
                )}

                {/* Social Media */}
                {(
                  (settingsToUse?.showFacebook !== false && settingsToUse?.facebook) ||
                  (settingsToUse?.showInstagram !== false && settingsToUse?.instagram) ||
                  (settingsToUse?.showWhatsapp !== false && settingsToUse?.whatsapp)
                ) && (
                    <div className="flex flex-wrap justify-center items-center gap-x-4 gap-y-2 mt-3 text-xs text-muted-foreground px-4">
                      {settingsToUse?.showFacebook !== false && settingsToUse?.facebook && (
                        <div className="flex items-center gap-1.5 min-w-fit">
                          <FacebookIcon className="w-3.5 h-3.5 text-[#1877F2] shrink-0" />
                          <span className="truncate max-w-[150px]">{settingsToUse.facebook}</span>
                        </div>
                      )}
                      {settingsToUse?.showInstagram !== false && settingsToUse?.instagram && (
                        <div className="flex items-center gap-1.5 min-w-fit">
                          <InstagramIcon className="w-3.5 h-3.5 text-[#E4405F] shrink-0" />
                          <span className="truncate max-w-[150px]">{settingsToUse.instagram}</span>
                        </div>
                      )}
                      {settingsToUse?.showWhatsapp !== false && settingsToUse?.whatsapp && (
                        <div className="flex items-center gap-1.5 min-w-fit">
                          <WhatsAppIcon className="w-3.5 h-3.5 text-[#25D366] shrink-0" />
                          <span className="truncate max-w-[150px]">{settingsToUse.whatsapp}</span>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              {/* Bill Info */}
              <div className="text-center mb-6 pb-4 border-b">
                <h3 className="font-semibold text-lg">Bill Details - {selectedBill.bill_no}</h3>
                <p className="text-sm text-muted-foreground">
                  {format(new Date(selectedBill.created_at), 'MMM dd, yyyy hh:mm a')}
                </p>
                {(selectedBill as any).order_type && (
                  <Badge className={`mt-1 ${(selectedBill as any).order_type === 'parcel' ? 'bg-amber-500 text-white' : 'bg-blue-500 text-white'}`}>
                    {(selectedBill as any).order_type === 'parcel' ? '📦 Parcel' : '🍽️ Dine In'}
                  </Badge>
                )}
              </div>
              <div className="flex justify-between items-center text-xs sm:text-sm mb-4 border-b pb-4">
                <div className="flex items-center gap-2">
                  <p className="font-medium">Date:</p>
                  <p>{format(new Date(selectedBill.date), 'dd/MM/yyyy')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">Total:</p>
                  <p className="font-bold text-lg">₹{selectedBill.total_amount.toFixed(2)}</p>
                </div>
              </div>

              <div>
                <div className="grid grid-cols-12 gap-2 mb-2 px-2 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  <div className="col-span-6">Item Name</div>
                  <div className="col-span-2 text-center">Qty/Kg</div>
                  <div className="col-span-2 text-right">Rate</div>
                  <div className="col-span-2 text-right">Value</div>
                </div>
                <div className="space-y-1.5">
                  {selectedBill.bill_items?.map((item, index) => {
                    const rawName = item.items?.name || (item as any).item_name_override || (item as any).name || 'Item';
                    const itemName = rawName.startsWith('Calci ') ? rawName.replace(/^Calci /, '') : rawName;
                    const itemUnit = item.items?.unit || (item as any).unit || 'pcs';
                    const itemBaseVal = item.items?.base_value || 1;
                    return (
                      <div key={index} className="grid grid-cols-12 gap-2 p-2 bg-muted/30 rounded-md items-center">
                        <div className="col-span-6">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <p className="font-bold text-xs truncate">{itemName}</p>
                            {item.items?.is_active === false && (
                              <Badge variant="destructive" className="h-4 text-[8px] px-1 translate-y-[1px]">Deleted</Badge>
                            )}
                          </div>
                        </div>
                        <div className="col-span-2 text-center font-bold text-primary text-xs">
                          {formatQuantityWithUnit(item.quantity, itemUnit)}
                        </div>
                        <div className="col-span-2 text-right text-[10px] text-muted-foreground">
                          ₹{item.price.toFixed(0)}/{itemBaseVal > 1 ? `${itemBaseVal}${getShortUnit(itemUnit)}` : getShortUnit(itemUnit)}
                        </div>
                        <div className="col-span-2 text-right font-bold text-xs">
                          ₹{item.total.toFixed(0)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between mt-4 px-2 py-3 bg-primary/5 rounded-xl border border-primary/10 shadow-inner">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Qty Count</span>
                    <span className="text-lg font-black text-primary leading-none mt-1">
                      {calculateSmartQtyCount((selectedBill.bill_items || []).map(bi => ({ quantity: bi.quantity, unit: bi.items?.unit || (bi as any).unit || 'pcs' })))}
                    </span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Items Count</span>
                    <span className="text-lg font-black text-foreground leading-none mt-1">
                      {selectedBill.bill_items?.length || 0}
                    </span>
                  </div>
                </div>
              </div>

              {selectedBill?.additional_charges && Array.isArray(selectedBill.additional_charges) && selectedBill.additional_charges.length > 0 && (
                <div className="space-y-1 pt-2 border-t">
                  <h4 className="font-medium text-sm">Additional Charges</h4>
                  {selectedBill.additional_charges.map((charge, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-muted/30 p-2 rounded text-sm">
                      <span className="text-muted-foreground">{charge.name}</span>
                      <span className="font-medium">₹{charge.amount.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              {selectedBill.discount > 0 && (
                <div className="p-3 bg-green-50 rounded-lg flex justify-between items-center">
                  <p className="text-xs sm:text-sm font-medium text-green-800">
                    Discount Applied
                  </p>
                  <p className="text-sm font-bold text-green-800">
                    -₹{selectedBill.discount.toFixed(2)}
                  </p>
                </div>
              )}

              {/* Payment Details (Split Payment) */}
              {selectedBill?.payment_details && Object.keys(selectedBill.payment_details).length > 0 && (
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-3 text-sm">Payment Split Details</h4>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm bg-muted/30 p-2 rounded">
                    {Object.entries(selectedBill.payment_details).map(([method, amount], index, arr) => (
                      <div key={method} className="flex items-center">
                        <span className="capitalize font-medium text-muted-foreground mr-1">{method}:</span>
                        <span className="font-semibold">₹{Number(amount).toFixed(2)}</span>
                        {index < arr.length - 1 && <span className="mx-2 text-muted-foreground">|</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* GST Tax Breakdown */}
              {(selectedBill as any)?.total_tax > 0 && (
                <div className="border-t pt-4">
                  <h4 className="font-medium mb-2 text-sm text-amber-800 dark:text-amber-400">Tax Details</h4>
                  <div className="bg-amber-50 dark:bg-amber-950/30 rounded-lg p-3">
                    {(() => {
                      const bill = selectedBill as any;
                      if (bill.is_composition) {
                        return (
                          <div className="flex justify-between text-sm">
                            <span className="text-amber-700 dark:text-amber-300">Tax (Composition)</span>
                            <span className="font-semibold text-amber-900 dark:text-amber-200">₹{bill.total_tax.toFixed(2)}</span>
                          </div>
                        );
                      }
                      try {
                        const summary = bill.tax_summary ? (typeof bill.tax_summary === 'string' ? JSON.parse(bill.tax_summary) : bill.tax_summary) : null;
                        const rawEntries = summary?.entries || [];
                        // Try entries[] format, fallback to numeric-key format
                        const taxEntries = rawEntries.length > 0 ? rawEntries : (() => {
                          if (summary && typeof summary === 'object') {
                            return Object.keys(summary).filter((k: string) => !isNaN(parseFloat(k))).map((rate: string) => ({
                              taxName: summary[rate].taxName || `GST ${rate}%`,
                              taxRate: parseFloat(rate),
                              taxableAmount: summary[rate].taxable || 0,
                              cgst: summary[rate].cgst || 0,
                              sgst: summary[rate].sgst || 0,
                              cess: summary[rate].cess || 0
                            }));
                          }
                          return [];
                        })();
                        if (taxEntries.length > 0) {
                          return (
                            <table className="w-full text-xs">
                              <thead>
                                <tr className="border-b border-amber-200 dark:border-amber-800">
                                  <th className="text-left py-1 text-amber-700 dark:text-amber-400 font-semibold">TaxName</th>
                                  <th className="text-right py-1 text-amber-700 dark:text-amber-400 font-semibold">Taxable</th>
                                  <th className="text-right py-1 text-amber-700 dark:text-amber-400 font-semibold">CGST</th>
                                  <th className="text-right py-1 text-amber-700 dark:text-amber-400 font-semibold">SGST</th>
                                </tr>
                              </thead>
                              <tbody>
                                {taxEntries.map((entry: any, i: number) => (
                                  <tr key={i}>
                                    <td className="py-1 text-amber-800 dark:text-amber-300">{entry.taxName || `GST ${entry.taxRate}%`}</td>
                                    <td className="text-right py-1 font-medium">{(entry.taxableAmount || 0).toFixed(2)}</td>
                                    <td className="text-right py-1 font-medium">{(entry.cgst || 0).toFixed(2)}</td>
                                    <td className="text-right py-1 font-medium">{(entry.sgst || 0).toFixed(2)}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          );
                        }
                      } catch { }
                      const halfTax = bill.total_tax / 2;
                      return (
                        <>
                          <div className="flex justify-between text-sm">
                            <span className="text-amber-700 dark:text-amber-300">CGST</span>
                            <span className="font-medium">₹{halfTax.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span className="text-amber-700 dark:text-amber-300">SGST</span>
                            <span className="font-medium">₹{halfTax.toFixed(2)}</span>
                          </div>
                        </>
                      );
                    })()}
                    {/* Round Off */}
                    {(selectedBill as any)?.round_off && (selectedBill as any).round_off !== 0 && (
                      <div className="flex justify-between text-xs pt-1 border-t border-amber-200 dark:border-amber-800 mt-1">
                        <span className="text-amber-600 dark:text-amber-400">Round Off</span>
                        <span className="font-medium">{(selectedBill as any).round_off > 0 ? '+' : ''}₹{(selectedBill as any).round_off.toFixed(2)}</span>
                      </div>
                    )}
                    {(selectedBill as any)?.customer_gstin && (
                      <div className="flex justify-between text-xs pt-1 border-t border-amber-200 dark:border-amber-800 mt-1">
                        <span className="text-amber-600 dark:text-amber-400">Customer GSTIN</span>
                        <span className="font-mono font-medium">{(selectedBill as any).customer_gstin}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* WhatsApp Share Section */}
              <div className="border-t pt-4 mt-4">
                <Button
                  variant="outline"
                  onClick={() => handleWhatsAppShareBill(selectedBill, 'image')}
                  disabled={sharingImage}
                  className="w-full gap-2 text-green-600 border-green-200 hover:bg-green-50 h-10"
                >
                  {sharingImage ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <WhatsAppIcon className="w-4 h-4" />
                  )}
                  {sharingImage ? 'Generating Image...' : 'Share via WhatsApp'}
                </Button>
              </div>
              {/* End of Buttons Container */}
            </div>
          </DialogContent>
        </Dialog>
      )
      }

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Bill?</AlertDialogTitle>
            <AlertDialogDescription>
              This will mark the bill as deleted and restore the stock quantities for all items in this bill.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteBill}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Restore Confirmation Dialog */}
      <AlertDialog open={restoreConfirmOpen} onOpenChange={setRestoreConfirmOpen}>
        <AlertDialogContent className="max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Restore Bill?</AlertDialogTitle>
            <AlertDialogDescription>
              This will restore the bill and reduce stock quantities for all items in this bill.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmRestoreBill}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Restore
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <ZReportDialog open={zReportOpen} onOpenChange={setZReportOpen} />
    </div >
  );
};

export default function ReportsProtected() {
  return (
    <PinLockGuard>
      <Reports />
      </PinLockGuard>
  );
}


