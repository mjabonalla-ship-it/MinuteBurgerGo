import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Put,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import { z } from 'zod';
import { RolePolicy } from '../auth/role.policy.js';
import { conflict } from '../common/errors.js';
import { idParam } from '../common/schemas.js';
import { StoreSettingsRepository } from '../store/store-settings.repository.js';
import { cartSummary } from './cart-totals.js';
import { CartRepository } from './cart.repository.js';

const quantitySchema = z.strictObject({
  quantity: z.number().int().min(1).max(99),
});
type QuantityBody = z.infer<typeof quantitySchema>;

/** The signed-in customer's cart (Product "Add to Cart", Cart screen). */
@Can(RolePolicy, 'shop')
@Controller('cart')
export class CartController {
  constructor(
    private readonly cart: CartRepository,
    private readonly store: StoreSettingsRepository,
  ) {}

  @Get()
  async get(@CurrentUser('id') userId: number) {
    const [lines, settings] = await Promise.all([
      this.cart.lines(userId),
      this.store.get(),
    ]);
    return cartSummary(lines, settings.pickupFee);
  }

  /** Sets the quantity (the stepper), adding the item if it isn't in the cart yet. */
  @Put('items/:productId')
  async setQuantity(
    @CurrentUser('id') userId: number,
    @Param('productId', { schema: idParam }) productId: number,
    @Body({ schema: quantitySchema }) body: QuantityBody,
  ) {
    const state = await this.cart.productState(productId);
    if (state === 'missing') throw new NotFoundException('Product not found');
    if (state === 'unavailable') {
      throw conflict(
        'PRODUCT_UNAVAILABLE',
        'This item is currently unavailable',
        { productId },
      );
    }
    await this.cart.setQuantity(userId, productId, body.quantity);
    return this.get(userId);
  }

  @Delete('items/:productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentUser('id') userId: number,
    @Param('productId', { schema: idParam }) productId: number,
  ) {
    if (!(await this.cart.removeLine(userId, productId))) {
      throw new NotFoundException('Item is not in the cart');
    }
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async clear(@CurrentUser('id') userId: number) {
    await this.cart.clear(userId);
  }
}
