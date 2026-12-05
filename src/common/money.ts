/**
 * Money helpers. MySQL DECIMAL(10,2) values arrive from mysql2 as strings;
 * sums are done in integer cents so no float rounding ever reaches a total.
 */
const MONEY = /^(\d{1,8})(?:\.(\d{1,2}))?$/;

export function toCents(value: string): number {
  const match = MONEY.exec(value.trim());
  if (!match) throw new Error(`Not a money value: "${value}"`);
  const [, whole, fraction = ''] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

export function formatCents(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) {
    throw new Error(`Not a cent amount: ${cents}`);
  }
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}
