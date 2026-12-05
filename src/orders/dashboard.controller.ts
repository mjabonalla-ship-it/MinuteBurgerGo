import { Controller, Get } from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { RolePolicy } from '../auth/role.policy.js';
import { OrdersRepository } from './orders.repository.js';

/** Admin Dashboard: the stat cards and the latest orders. */
@Can(RolePolicy, 'administer')
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly orders: OrdersRepository) {}

  @Get()
  async get() {
    const [ordersByStatus, products, latest] = await Promise.all([
      this.orders.countByStatus(),
      this.orders.productCounts(),
      this.orders.list({}, { limit: 5 }),
    ]);
    return {
      totalOrders: Object.values(ordersByStatus).reduce((a, b) => a + b, 0),
      ordersByStatus,
      totalProducts: products.totalProducts,
      unavailableItems: products.unavailableItems,
      latestOrders: latest.items,
    };
  }
}
