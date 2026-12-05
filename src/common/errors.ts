import { ConflictException, HttpStatus } from '@nestjs/common';

/**
 * A 409 the app can act on: `code` is stable for clients to branch on
 * (e.g. CART_EMPTY, ITEMS_UNAVAILABLE, ORDER_STATUS_CHANGED), `message` is
 * for people. Same body shape as Nest's own errors, plus `code` and `details`.
 */
export function conflict(
  code: string,
  message: string,
  details?: Record<string, unknown>,
) {
  return new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    error: 'Conflict',
    code,
    message,
    ...(details ? { details } : {}),
  });
}
