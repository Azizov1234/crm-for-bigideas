import { Decimal } from '@prisma/client/runtime/library';

export function toNumber(value: Decimal | bigint | number | null | undefined): number {
  if (value === null || value === undefined) {
    return 0;
  }
  if (typeof value === 'bigint') {
    return Number(value);
  }
  if (typeof value === 'number') {
    return value;
  }
  return Number(value.toString());
}

export function toNullableNumber(value: Decimal | bigint | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return toNumber(value);
}

export function toId(value: bigint | number | null | undefined): number | null {
  if (value === null || value === undefined) {
    return null;
  }
  return typeof value === 'bigint' ? Number(value) : value;
}

export function cleanString(value: string | null | undefined): string | null {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}
