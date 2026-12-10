import { Decimal } from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export function toDecimal(value: Decimal.Value): Decimal {
  return new Decimal(value);
}

export function roundMoney(value: Decimal.Value): number {
  return new Decimal(value).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function addMoney(a: Decimal.Value, b: Decimal.Value): Decimal {
  return new Decimal(a).plus(b).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function subMoney(a: Decimal.Value, b: Decimal.Value): Decimal {
  return Decimal.max(0, new Decimal(a).minus(b)).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function mulMoney(a: Decimal.Value, b: Decimal.Value): Decimal {
  return new Decimal(a).times(b).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function percentOf(amount: Decimal.Value, percent: Decimal.Value): Decimal {
  return new Decimal(amount)
    .times(percent)
    .dividedBy(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function toPaise(amount: Decimal.Value): number {
  return new Decimal(amount).times(100).toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toNumber();
}

export function paiseToRupees(paise: number): number {
  return new Decimal(paise).dividedBy(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export function formatInr(amount: number): string {
  return `INR ${new Decimal(amount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toFixed(2)}`;
}
