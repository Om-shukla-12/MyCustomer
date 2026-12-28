/**
 * Formats an integer or decimal rupee amount using Indian digit grouping (e.g. ₹1,23,456).
 * Implemented manually so output is consistent across Hermes, JSC, and web.
 */
export function formatINR(amount: number): string {
  const isNegative = amount < 0;
  const abs = Math.abs(amount);
  const hasDecimals = !Number.isInteger(abs);
  const [intPart, decPart] = (hasDecimals ? abs.toFixed(2) : String(Math.round(abs))).split('.');

  const formattedInt =
    intPart.length <= 3
      ? intPart
      : `${intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${intPart.slice(-3)}`;

  const sign = isNegative ? '-' : '';
  return `${sign}₹${formattedInt}${decPart ? `.${decPart}` : ''}`;
}
