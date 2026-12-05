import { allowedNextStatuses, nextStatus } from './order-status.js';

describe('order status rules', () => {
  it('moves one step forward through the lifecycle', () => {
    expect(nextStatus('pending')).toBe('confirmed');
    expect(nextStatus('confirmed')).toBe('preparing');
    expect(nextStatus('preparing')).toBe('ready_for_pickup');
    expect(nextStatus('ready_for_pickup')).toBeNull();
  });

  it('lets employees take only the next step', () => {
    expect(allowedNextStatuses('employee', 'pending')).toEqual(['confirmed']);
    expect(allowedNextStatuses('employee', 'preparing')).toEqual([
      'ready_for_pickup',
    ]);
    expect(allowedNextStatuses('employee', 'ready_for_pickup')).toEqual([]);
  });

  it('lets admins set any other status, as the Order Detail chips do', () => {
    expect(allowedNextStatuses('admin', 'preparing')).toEqual([
      'pending',
      'confirmed',
      'ready_for_pickup',
    ]);
  });

  it('gives customers no status changes', () => {
    expect(allowedNextStatuses('customer', 'pending')).toEqual([]);
  });
});
