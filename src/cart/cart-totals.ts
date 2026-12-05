import { formatCents, toCents } from '../common/money.js';
import type { CartLine } from './cart.repository.js';

/** What the Cart and Checkout screens show. Unavailable lines are shown but not charged. */
export function cartSummary(lines: CartLine[], pickupFee: string) {
  const items = lines.map((line) => ({
    ...line,
    lineTotal: formatCents(toCents(line.unitPrice) * line.quantity),
  }));
  const subtotalCents = lines
    .filter((l) => l.isAvailable)
    .reduce((sum, l) => sum + toCents(l.unitPrice) * l.quantity, 0);
  const feeCents = subtotalCents > 0 ? toCents(pickupFee) : 0;
  return {
    items,
    itemCount: lines
      .filter((l) => l.isAvailable)
      .reduce((n, l) => n + l.quantity, 0),
    hasUnavailableItems: lines.some((l) => !l.isAvailable),
    subtotal: formatCents(subtotalCents),
    pickupFee: formatCents(feeCents),
    total: formatCents(subtotalCents + feeCents),
  };
}
