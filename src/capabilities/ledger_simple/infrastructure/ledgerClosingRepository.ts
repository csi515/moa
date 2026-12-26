import { getCoreClient } from '@/lib/supabase';
import type { Json } from '@/lib/supabase/database.types';
import type { DailyClosingState, LedgerEntry } from '../domain/ledgerSimpleEngine';

export interface DailyLedgerRecord {
  openingCash: number;
  entries: LedgerEntry[];
  closing: DailyClosingState;
}

type LedgerClosingRow = {
  closing_date: string;
  opening_cash: number;
  counted_cash: number;
  variance_amount: number;
  is_locked: boolean;
  locked_at: string | null;
  locked_by: string | null;
  entries: unknown;
};

function mapRowToDailyLedger(date: string, row: LedgerClosingRow): DailyLedgerRecord {
  const rawEntries = Array.isArray(row.entries) ? (row.entries as LedgerEntry[]) : [];
  return {
    openingCash: Number(row.opening_cash) || 0,
    entries: rawEntries,
    closing: {
      date: row.closing_date || date,
      isLocked: Boolean(row.is_locked),
      lockedAt: row.locked_at ?? undefined,
      lockedBy: row.locked_by ?? undefined,
      countedCash: Number(row.counted_cash) || 0,
      varianceAmount: Number(row.variance_amount) || 0,
    },
  };
}

export async function fetchDailyLedgerClosing(
  organizationId: string,
  closingDate: string
): Promise<DailyLedgerRecord | null> {
  const client = getCoreClient();
  const { data, error } = await client
    .from('ledger_closings')
    .select(
      'closing_date, opening_cash, counted_cash, variance_amount, is_locked, locked_at, locked_by, entries'
    )
    .eq('organization_id', organizationId)
    .eq('closing_date', closingDate)
    .maybeSingle();

  if (error) throw new Error(error.message || '장부 마감 데이터를 불러오지 못했습니다.');
  if (!data) return null;
  return mapRowToDailyLedger(closingDate, data as LedgerClosingRow);
}

export async function saveDailyLedgerEntriesRemote(params: {
  organizationId: string;
  closingDate: string;
  openingCash: number;
  entries: LedgerEntry[];
}): Promise<DailyLedgerRecord> {
  const client = getCoreClient();
  const { data, error } = await client.rpc('upsert_ledger_closing_entries', {
    p_organization_id: params.organizationId,
    p_closing_date: params.closingDate,
    p_opening_cash: params.openingCash,
    p_entries: params.entries as unknown as Json,
  });

  if (error || !data) {
    throw new Error(error?.message || '장부 내역 저장에 실패했습니다.');
  }
  return mapRowToDailyLedger(params.closingDate, data as unknown as LedgerClosingRow);
}

export async function lockDailyLedgerRemote(params: {
  organizationId: string;
  closingDate: string;
  openingCash: number;
  countedCash: number;
  varianceAmount: number;
  entries: LedgerEntry[];
}): Promise<DailyLedgerRecord> {
  const client = getCoreClient();
  const { data, error } = await client.rpc('lock_ledger_closing', {
    p_organization_id: params.organizationId,
    p_closing_date: params.closingDate,
    p_opening_cash: params.openingCash,
    p_counted_cash: params.countedCash,
    p_variance_amount: params.varianceAmount,
    p_entries: params.entries as unknown as Json,
  });

  if (error || !data) {
    throw new Error(error?.message || '일일 마감 잠금에 실패했습니다.');
  }
  return mapRowToDailyLedger(params.closingDate, data as unknown as LedgerClosingRow);
}
