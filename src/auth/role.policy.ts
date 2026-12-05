import { Policy } from '@nestjs/authorization';
import type { AuthUser } from '../users/users.repository.js';

/**
 * Who may call which group of routes. Record-level rules (a customer sees
 * only their own orders) live in the services' queries, scoped by owner.
 */
@Policy()
export class RolePolicy {
  /** Cart, checkout: customers only. */
  shop(user: AuthUser | null) {
    return user?.role === 'customer';
  }

  /** Order queue and status changes: employees and admins. */
  handleOrders(user: AuthUser | null) {
    return user?.role === 'employee' || user?.role === 'admin';
  }

  /** Menu, staff accounts, store settings, dashboard. */
  administer(user: AuthUser | null) {
    return user?.role === 'admin';
  }
}
