/** Explicit payment actions override automatic printing; older callers keep their default. */
export function shouldPrintTablePayment(action: 'print' | 'no-print' | undefined, autoPrint: boolean): boolean {
  return action === 'print' || (action === undefined && autoPrint);
}