import {
  ORDER_STATUSES,
  type OrderStatus,
  type Role,
} from '../database/schema.js';

/** The status after this one, or null at the end of the lifecycle. */
export function nextStatus(status: OrderStatus): OrderStatus | null {
  return ORDER_STATUSES.at(ORDER_STATUSES.indexOf(status) + 1) ?? null;
}

/**
 * What a role may change an order's status to. Employees step forward one
 * status at a time (Confirm Order, Start Preparing, Mark as Ready); admins
 * may pick any other status from the chips on Order Detail.
 */
export function allowedNextStatuses(
  role: Role,
  current: OrderStatus,
): OrderStatus[] {
  if (role === 'admin') return ORDER_STATUSES.filter((s) => s !== current);
  if (role === 'employee') {
    const next = nextStatus(current);
    return next ? [next] : [];
  }
  return [];
}
