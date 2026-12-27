// The one place that turns an amount into text. No Vue, no fetch, no DOM.

// What an amount means when the API doesn't say.
export const DEFAULT_CURRENCY = 'usd';
export const DEFAULT_DECIMALS = 2;

// `decimals` describes the amount as sent, not what to show: ISK is sent with 2 (1840000 is
// 18,400 kr) and shown with none. Intl knows how many decimals to show for each currency.
//
// The locale is fixed so everyone sees the same text, and so that currencies sharing a sign stay
// apart: "$" is always US dollars, and Canadian dollars are "CA$".
export function formatPrice(amount, currency, decimals) {
  currency ??= DEFAULT_CURRENCY;
  decimals ??= DEFAULT_DECIMALS;
  const value = amount / 10 ** decimals;
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
  } catch {
    // Intl throws on a malformed code. Show it as it came: a "$" could be the wrong currency.
    return `${value.toFixed(decimals)} ${currency}`;
  }
}
