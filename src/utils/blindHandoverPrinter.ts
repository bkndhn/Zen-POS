import { DENOMINATIONS, denominationTotal, type DenominationCounts } from './shiftReconciliation';
import { calibrationCommands, getReceiptCalibration, normalizeCalibration, type ReceiptCalibration } from './receiptCalibration';

/** No expected amount, sales or variance is accepted by this printer. */
export interface BlindHandoverData {
  shopName: string;
  shiftName: string;
  date: string;
  openingFloat: number;
  counts: DenominationCounts;
  safeDrop: number;
  handoverStaff: string;
}
const clean = (value: string) => value.replace(/[\x00-\x1f\x7f]/g, ' ').replace(/[^\x20-\x7e]/g, '?');
export function blindHandoverLines(data: BlindHandoverData, columns: number): string[] {
  const lines: string[] = [];
  const add = (value: string) => {
    const text = clean(value);
    for (let i = 0; i < text.length; i += columns) lines.push(text.slice(i, i + columns));
  };
  const row = (label: string, amount: number) => { add(label); add(`Rs ${amount.toFixed(2)}`.padStart(columns)); };
  add('ZENPOS'); add('BLIND HANDOVER'); add(data.shopName); add(data.shiftName); add(data.date);
  add('-'.repeat(columns)); row('Opening float', data.openingFloat);
  for (const d of DENOMINATIONS) {
    const count = Math.max(0, Number(data.counts[d.key]) || 0);
    if (!count) continue;
    add(d.key === 'coins' ? 'Coins' : `${d.value} x ${count}`);
    add(`Rs ${(count * d.value).toFixed(2)}`.padStart(columns));
  }
  const actual = denominationTotal(data.counts);
  add('-'.repeat(columns)); row('COUNTED CASH', actual);
  row('Safe drop', data.safeDrop); row('Next shift float', Math.max(0, actual - data.safeDrop));
  add(`Handover to: ${data.handoverStaff || '________________'}`);
  add('Outgoing: ________________'); add('Incoming: ________________');
  return lines;
}
export function buildBlindHandoverBytes(data: BlindHandoverData, calibration: ReceiptCalibration = getReceiptCalibration()): Uint8Array {
  const { columns, setup, finish } = calibrationCommands(normalizeCalibration(calibration));
  const text = new TextEncoder().encode(blindHandoverLines(data, columns).join('\n') + '\n');
  return new Uint8Array([0x1b, 0x40, ...setup, 0x1b, 0x45, 1, ...text, 0x1b, 0x45, 0, ...finish]);
}
export async function printBlindHandover(data: BlindHandoverData): Promise<boolean> {
  try {
    const { printerManager } = await import('./printerManager');
    return await printerManager.printRawBytes(buildBlindHandoverBytes(data));
  } catch (error) {
    console.warn('[Handover] thermal print failed, falling back to browser print:', error);
    return false;
  }
}
export function printBlindHandoverBrowser(data: BlindHandoverData): boolean {
  const win = window.open('', '_blank');
  if (!win) return false;
  const calibration = getReceiptCalibration();
  const { columns } = calibrationCommands(calibration);
  const text = blindHandoverLines(data, columns).join('\n');
  win.document.title = 'ZenPOS — Blind handover';
  const pre = win.document.createElement('pre');
  pre.textContent = text;
  pre.style.font = 'bold 10px monospace';
  pre.style.whiteSpace = 'pre-wrap';
  win.document.body.style.width = calibration.width;
  win.document.body.style.margin = '0';
  win.document.body.appendChild(pre);
  win.document.close(); win.focus(); win.print();
  return true;
}