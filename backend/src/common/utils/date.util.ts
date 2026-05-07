export function startOfMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
}

export function endOfMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
}

export function monthRange(year: number, month: number): { start: Date; end: Date } {
  return {
    start: startOfMonth(year, month),
    end: endOfMonth(year, month),
  };
}

export function dayRange(date: Date): { start: Date; end: Date } {
  return {
    start: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0)),
    end: new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999)),
  };
}

export function parseYearMonthFallback(year?: number, month?: number): { year: number; month: number } {
  const now = new Date();
  return {
    year: year ?? now.getUTCFullYear(),
    month: month ?? now.getUTCMonth() + 1,
  };
}

export function ensureYearMonthPair(year?: number, month?: number): void {
  const onlyYear = year !== undefined && month === undefined;
  const onlyMonth = month !== undefined && year === undefined;

  if (onlyYear || onlyMonth) {
    throw new BadRequestException('year and month must be provided together');
  }
}

export function ensureValidDateRange(startDate: Date, endDate: Date): void {
  if (startDate.getTime() > endDate.getTime()) {
    throw new BadRequestException('startDate must be before or equal to endDate');
  }
}
import { BadRequestException } from '@nestjs/common';
