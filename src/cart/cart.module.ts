import { Module } from '@nestjs/common';
import { StoreModule } from '../store/store.module.js';
import { CartController } from './cart.controller.js';
import { CartRepository } from './cart.repository.js';

@Module({
  imports: [StoreModule],
  controllers: [CartController],
  providers: [CartRepository],
})
export class CartModule {}
