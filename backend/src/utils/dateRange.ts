import { env } from '../config/env.js';
import { BadRequestError } from './errors.js';

export interface AnalyticsFilterInput {
  from?: string;
  to?: string;
  financialYear?: string;
  month?: string;
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  wardId?: string;
  propertyType?: string;
  assessmentStatus?: string;
  paymentStatus?: string;
  timezone?: string;
}

export interface ResolvedDateWindow {
  fromDate?: string;
  toDate?: string;
  startUtcIso?: string;
  endUtcIso?: string;
  timezone: string;
  previousWindow?: {
    fromDate: string;
    toDate: string;
    startUtcIso: string;
    endUtcIso: string;
    label: string;
  };
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns timezone offset in milliseconds (local - UTC) at a given UTC instant.
 */
export function getTimeZoneOffsetMs(dateUtc: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dateUtc);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === '24' ? '00' : (map.hour ?? '00');
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(hour),
    Number(map.minute),
    Number(map.second),
  );
  return asUtc - dateUtc.getTime();
}

/**
 * Converts a local calendar date YYYY-MM-DD in `timeZone` to the UTC ISO instant
 * representing 00:00:00.000 (start) or 23:59:59.999 (end) in that timezone.
 */
export function localDateBoundaryToUtcIso(
  dateStr: string,
  boundary: 'start' | 'end',
  timeZone: string = env.APP_TIMEZONE,
): string {
  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);

  const targetLocalMs =
    boundary === 'start'
      ? Date.UTC(year, month - 1, day, 0, 0, 0, 0)
      : Date.UTC(year, month - 1, day, 23, 59, 59, 999);

  const offset1 = getTimeZoneOffsetMs(new Date(targetLocalMs), timeZone);
  const offset2 = getTimeZoneOffsetMs(new Date(targetLocalMs - offset1), timeZone);
  return new Date(targetLocalMs - offset2).toISOString();
}

/**
 * Formats an ISO timestamp into local YYYY-MM-DD in the specified timezone.
 */
export function formatIsoInTimeZone(
  isoTimestamp: string,
  timeZone: string = env.APP_TIMEZONE,
): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(isoTimestamp));
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function addDaysToYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const ms = Date.UTC(y!, m! - 1, d!) + deltaDays * 86_400_000;
  const dt = new Date(ms);
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function getFinancialYearBounds(
  financialYear: string,
  startMonth = env.FINANCIAL_YEAR_START_MONTH,
  startDay = env.FINANCIAL_YEAR_START_DAY,
): { fromDate: string; toDate: string } {
  const match = /^(\d{4})-(\d{4})$/.exec(financialYear.trim());
  if (!match) {
    throw new BadRequestError('Financial year must match YYYY-YYYY format', 'INVALID_FINANCIAL_YEAR');
  }
  const startYear = Number(match[1]);
  const endYear = Number(match[2]);
  if (endYear !== startYear + 1) {
    throw new BadRequestError(
      'Financial year end year must be exactly start year + 1',
      'INVALID_FINANCIAL_YEAR',
    );
  }

  const clampedStartDay = Math.min(startDay, daysInMonth(startYear, startMonth));
  const fromDate = `${startYear}-${pad2(startMonth)}-${pad2(clampedStartDay)}`;

  const nextStartDay = Math.min(startDay, daysInMonth(endYear, startMonth));
  const nextFyStart = `${endYear}-${pad2(startMonth)}-${pad2(nextStartDay)}`;
  const toDate = addDaysToYmd(nextFyStart, -1);

  return { fromDate, toDate };
}

export function getQuarterBounds(
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4',
  financialYear?: string,
  startMonth = env.FINANCIAL_YEAR_START_MONTH,
): { fromDate: string; toDate: string } {
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  const defaultFyStart = currentMonth >= startMonth ? currentYear : currentYear - 1;
  const baseStartYear = financialYear
    ? Number(financialYear.split('-')[0])
    : defaultFyStart;

  const qIndex = Number(quarter.slice(1)) - 1; // 0..3
  const zeroBasedMonth = startMonth - 1 + qIndex * 3;
  const qStartYear = baseStartYear + Math.floor(zeroBasedMonth / 12);
  const qStartMonth = (zeroBasedMonth % 12) + 1;

  const qEndZeroBasedMonth = zeroBasedMonth + 2;
  const qEndYear = baseStartYear + Math.floor(qEndZeroBasedMonth / 12);
  const qEndMonth = (qEndZeroBasedMonth % 12) + 1;

  const fromDate = `${qStartYear}-${pad2(qStartMonth)}-01`;
  const toDate = `${qEndYear}-${pad2(qEndMonth)}-${pad2(daysInMonth(qEndYear, qEndMonth))}`;
  return { fromDate, toDate };
}

export function getMonthBounds(
  monthParam: string,
  financialYear?: string,
  startMonth = env.FINANCIAL_YEAR_START_MONTH,
): { fromDate: string; toDate: string } {
  const ymMatch = /^(\d{4})-(\d{2})$/.exec(monthParam.trim());
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const month = Number(ymMatch[2]);
    if (month < 1 || month > 12) {
      throw new BadRequestError('Month must be between 01 and 12', 'INVALID_MONTH');
    }
    return {
      fromDate: `${year}-${pad2(month)}-01`,
      toDate: `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`,
    };
  }

  const mMatch = /^(\d{1,2})$/.exec(monthParam.trim());
  if (mMatch) {
    const month = Number(mMatch[1]);
    if (month < 1 || month > 12) {
      throw new BadRequestError('Month must be between 1 and 12', 'INVALID_MONTH');
    }
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const currentMonth = now.getUTCMonth() + 1;
    const fyStartYear = financialYear
      ? Number(financialYear.split('-')[0])
      : currentMonth >= startMonth
        ? currentYear
        : currentYear - 1;
    const year = month >= startMonth ? fyStartYear : fyStartYear + 1;
    return {
      fromDate: `${year}-${pad2(month)}-01`,
      toDate: `${year}-${pad2(month)}-${pad2(daysInMonth(year, month))}`,
    };
  }

  throw new BadRequestError('Month must be YYYY-MM or 1..12', 'INVALID_MONTH');
}

export function resolveDateWindow(filters: AnalyticsFilterInput): ResolvedDateWindow {
  const timezone = filters.timezone || env.APP_TIMEZONE;
  if (!isValidTimeZone(timezone)) {
    throw new BadRequestError(`Unsupported timezone: ${timezone}`, 'INVALID_TIMEZONE');
  }

  let effectiveFrom = filters.from;
  let effectiveTo = filters.to;

  if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) {
    throw new BadRequestError('Start date (from) cannot be after end date (to)', 'INVALID_DATE_RANGE');
  }

  if (filters.quarter) {
    const qBounds = getQuarterBounds(filters.quarter, filters.financialYear);
    if (!effectiveFrom || qBounds.fromDate > effectiveFrom) effectiveFrom = qBounds.fromDate;
    if (!effectiveTo || qBounds.toDate < effectiveTo) effectiveTo = qBounds.toDate;
  }

  if (filters.month) {
    const mBounds = getMonthBounds(filters.month, filters.financialYear);
    if (!effectiveFrom || mBounds.fromDate > effectiveFrom) effectiveFrom = mBounds.fromDate;
    if (!effectiveTo || mBounds.toDate < effectiveTo) effectiveTo = mBounds.toDate;
  }

  // If financialYear is set without explicit date bounds, use FY bounds for time-series/payment windowing
  if (filters.financialYear && !effectiveFrom && !effectiveTo) {
    const fyBounds = getFinancialYearBounds(filters.financialYear);
    effectiveFrom = fyBounds.fromDate;
    effectiveTo = fyBounds.toDate;
  }

  if (effectiveFrom && effectiveTo && effectiveFrom > effectiveTo) {
    throw new BadRequestError(
      'Selected filter combination produces an empty or invalid date range',
      'INVALID_DATE_RANGE',
    );
  }

  const startUtcIso = effectiveFrom
    ? localDateBoundaryToUtcIso(effectiveFrom, 'start', timezone)
    : undefined;
  const endUtcIso = effectiveTo
    ? localDateBoundaryToUtcIso(effectiveTo, 'end', timezone)
    : undefined;

  let previousWindow: ResolvedDateWindow['previousWindow'];
  if (effectiveFrom && effectiveTo) {
    if (
      filters.financialYear &&
      !filters.from &&
      !filters.to &&
      !filters.month &&
      !filters.quarter
    ) {
      const startYear = Number(filters.financialYear.split('-')[0]) - 1;
      const prevFy = `${startYear}-${startYear + 1}`;
      const prevBounds = getFinancialYearBounds(prevFy);
      previousWindow = {
        fromDate: prevBounds.fromDate,
        toDate: prevBounds.toDate,
        startUtcIso: localDateBoundaryToUtcIso(prevBounds.fromDate, 'start', timezone),
        endUtcIso: localDateBoundaryToUtcIso(prevBounds.toDate, 'end', timezone),
        label: `vs FY ${prevFy}`,
      };
    } else {
      const startMs = Date.parse(`${effectiveFrom}T00:00:00Z`);
      const endMs = Date.parse(`${effectiveTo}T00:00:00Z`);
      const spanDays = Math.max(1, Math.round((endMs - startMs) / 86_400_000) + 1);
      const prevTo = addDaysToYmd(effectiveFrom, -1);
      const prevFrom = addDaysToYmd(prevTo, -(spanDays - 1));
      previousWindow = {
        fromDate: prevFrom,
        toDate: prevTo,
        startUtcIso: localDateBoundaryToUtcIso(prevFrom, 'start', timezone),
        endUtcIso: localDateBoundaryToUtcIso(prevTo, 'end', timezone),
        label: `vs ${prevFrom} to ${prevTo}`,
      };
    }
  }

  return {
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    startUtcIso,
    endUtcIso,
    timezone,
    previousWindow,
  };
}

export function isTimestampInUtcWindow(
  isoTs: string | null | undefined,
  startUtcIso?: string,
  endUtcIso?: string,
): boolean {
  if (!isoTs) return false;
  const ms = Date.parse(isoTs);
  if (Number.isNaN(ms)) return false;
  if (startUtcIso && ms < Date.parse(startUtcIso)) return false;
  if (endUtcIso && ms > Date.parse(endUtcIso)) return false;
  return true;
}

export function getPeriodKeyInTimeZone(
  isoTs: string,
  granularity: 'daily' | 'monthly' | 'yearly',
  timeZone: string = env.APP_TIMEZONE,
): string {
  const ymd = formatIsoInTimeZone(isoTs, timeZone);
  if (granularity === 'daily') return ymd;
  if (granularity === 'monthly') return ymd.slice(0, 7);
  return ymd.slice(0, 4);
}
