import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller.js';
import { OrdersController } from './orders.controller.js';
import { OrdersRepository } from './orders.repository.js';
import { OrdersService } from './orders.service.js';

@Module({
  controllers: [OrdersController, DashboardController],
  providers: [OrdersRepository, OrdersService],
})
export class OrdersModule {}
