import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import { idParam, pageQuery } from '../common/schemas.js';
import { ORDER_STATUSES } from '../database/schema.js';
import type { AuthUser } from '../users/users.repository.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

const placeOrderSchema = z.strictObject({
  notes: z.string().trim().max(255).optional(),
});
type PlaceOrderBody = z.infer<typeof placeOrderSchema>;

const listQuery = pageQuery
  .extend({ status: z.enum(ORDER_STATUSES).optional() })
  .strict();
type ListQuery = z.infer<typeof listQuery>;

const statusSchema = z.strictObject({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(255).optional(),
});
type StatusBody = z.infer<typeof statusSchema>;

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly service: OrdersService,
    private readonly orders: OrdersRepository,
  ) {}

  /** Checkout: turns the cart into an order (cash on pickup, in store). 201 with the order. */
  @Can(RolePolicy, 'shop')
  @Post()
  place(
    @CurrentUser() user: AuthUser,
    @Body({ schema: placeOrderSchema }) body: PlaceOrderBody,
  ) {
    return this.service.place(user, body.notes ?? null);
  }

  /** Customer: Order History. Staff: the order queue, one status tab at a time. Newest first. */
  @Can.Anyone()
  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query({ schema: listQuery }) query: ListQuery,
  ) {
    return this.orders.list(this.service.scopeFor(user), query);
  }

  /** Counts per status for the Employee Home cards. Declared before ':id'. */
  @Can(RolePolicy, 'handleOrders')
  @Get('summary')
  summary() {
    return this.orders.countByStatus();
  }

  /** Confirmation, Tracking and Order Detail. `allowedNextStatuses` drives the staff buttons. */
  @Can.Anyone()
  @Get(':id')
  get(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParam }) id: number,
  ) {
    return this.service.get(user, id);
  }

  /** Confirm Order, Start Preparing, Mark as Ready. */
  @Can(RolePolicy, 'handleOrders')
  @Patch(':id/status')
  changeStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', { schema: idParam }) id: number,
    @Body({ schema: statusSchema }) body: StatusBody,
  ) {
    return this.service.changeStatus(user, id, body.status, body.note ?? null);
  }
}
