import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { conflict } from '../common/errors.js';
import type { OrderStatus } from '../database/schema.js';
import type { AuthUser } from '../users/users.repository.js';
import { allowedNextStatuses } from './order-status.js';
import { OrdersRepository, type OrderScope } from './orders.repository.js';

@Injectable()
export class OrdersService {
  constructor(private readonly orders: OrdersRepository) {}

  /** Customers see their own orders; staff see every order. */
  scopeFor(user: AuthUser): OrderScope {
    return user.role === 'customer' ? { customerId: user.id } : {};
  }

  async place(customer: AuthUser, notes: string | null) {
    const id = await this.orders.placeFromCart(customer, notes);
    return (await this.orders.find(id, {}))!;
  }

  async get(user: AuthUser, id: number) {
    const order = await this.orders.find(id, this.scopeFor(user));
    // Someone else's order is simply not found: ids are sequential, so 403 would confirm it exists.
    if (!order) throw new NotFoundException('Order not found');
    return {
      ...order,
      allowedNextStatuses: allowedNextStatuses(user.role, order.status),
    };
  }

  /**
   * One status change. Employees may only take the next step; admins may
   * pick any other status. The write is conditional on the status the
   * caller saw, so two staff tapping at once can't both advance it.
   */
  async changeStatus(
    staff: AuthUser,
    id: number,
    to: OrderStatus,
    note: string | null,
  ) {
    const from = await this.orders.currentStatus(id);
    if (!from) throw new NotFoundException('Order not found');
    if (!allowedNextStatuses(staff.role, from).includes(to)) {
      throw new UnprocessableEntityException(
        `An order that is ${from} can't be set to ${to}`,
      );
    }
    if (!(await this.orders.changeStatus(id, from, to, staff.id, note))) {
      throw conflict(
        'ORDER_STATUS_CHANGED',
        'This order was just updated by someone else. Refresh and try again.',
      );
    }
    return this.get(staff, id);
  }
}
