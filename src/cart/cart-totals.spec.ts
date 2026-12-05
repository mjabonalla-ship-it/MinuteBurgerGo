import { cartSummary } from './cart-totals.js';
import type { CartLine } from './cart.repository.js';

const line = (over: Partial<CartLine>): CartLine => ({
  productId: 1,
  name: 'Classic Beef Burger',
  imageUrl: null,
  unitPrice: '99.00',
  quantity: 1,
  isAvailable: true,
  ...over,
});

describe('cartSummary', () => {
  it('totals the MB-1042 cart from the design to ₱366.00', () => {
    const summary = cartSummary(
      [
        line({ productId: 1, unitPrice: '99.00', quantity: 2 }),
        line({ productId: 6, unitPrice: '49.00', quantity: 1 }),
        line({ productId: 4, unitPrice: '119.00', quantity: 1 }),
      ],
      '0.00',
    );
    expect(summary).toMatchObject({
      subtotal: '366.00',
      pickupFee: '0.00',
      total: '366.00',
      itemCount: 4,
    });
    expect(summary.items[0].lineTotal).toBe('198.00');
  });

  it('leaves unavailable lines out of the totals but flags them', () => {
    const summary = cartSummary(
      [
        line({ quantity: 1 }),
        line({ productId: 3, unitPrice: '129.00', isAvailable: false }),
      ],
      '10.00',
    );
    expect(summary).toMatchObject({
      subtotal: '99.00',
      total: '109.00',
      hasUnavailableItems: true,
      itemCount: 1,
    });
  });

  it('charges no pickup fee on an empty cart', () => {
    expect(cartSummary([], '10.00')).toMatchObject({
      subtotal: '0.00',
      pickupFee: '0.00',
      total: '0.00',
    });
  });
});
