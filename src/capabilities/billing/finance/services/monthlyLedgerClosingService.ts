import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';

export interface MonthlyLedgerClosingRecord {
  id: string;
  organizationId: string;
  closingMonth: string;
  totalIncome: number;
  totalExpense: number;
  netProfit: number;
  isLocked: boolean;
  lockedAt: string | null;
  lockedBy: string | null;
  note: string | null;
}

type MonthlyLedgerClosingRow = {
  id: string;
  organization_id: string;
  closing_month: string;
  total_income: number;
  total_expense: number;
  net_profit: number;
  is_locked: boolean;
  locked_at: string | null;
  locked_by: string | null;
  note: string | null;
};

function mapRow(row: MonthlyLedgerClosingRow): MonthlyLedgerClosingRecord {
  return {
    id: row.id,
    organizationId: row.organization_id,
    closingMonth: row.closing_month,
    totalIncome: Number(row.total_income) || 0,
    totalExpense: Number(row.total_expense) || 0,
    netProfit: Number(row.net_profit) || 0,
    isLocked: Boolean(row.is_locked),
    lockedAt: row.locked_at ?? null,
    lockedBy: row.locked_by ?? null,
    note: row.note ?? null,
  };
}

export async function fetchMonthlyLedgerClosing(
  organizationId: string,
  closingMonth: string
): Promise<MonthlyLedgerClosingRecord | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  const client = getCoreClient();
  const { data, error } = await client
    .from('monthly_ledger_closings')
    .select(
      'id, organization_id, closing_month, total_income, total_expense, net_profit, is_locked, locked_at, locked_by, note'
    )
    .eq('organization_id', organizationId)
    .eq('closing_month', closingMonth)
    .maybeSingle();

  if (error) {
    throw new Error(error.message || '월별 장부 마감 정보를 불러오지 못했습니다.');
  }
  if (!data) return null;
  return mapRow(data as MonthlyLedgerClosingRow);
}

export async function closeMonthlyLedger(params: {
  organizationId: string;
  closingMonth: string;
  totalIncome: number;
  totalExpense: number;
  note?: string;
}): Promise<MonthlyLedgerClosingRecord> {
  if (!isSupabaseConfigured()) {
    throw new Error('데이터베이스가 설정되지 않아 월별 장부 마감을 저장할 수 없습니다.');
  }

  const client = getCoreClient();
  const { data, error } = await client.rpc('close_monthly_ledger', {
    p_organization_id: params.organizationId,
    p_closing_month: params.closingMonth,
    p_total_income: params.totalIncome,
    p_total_expense: params.totalExpense,
    p_note: params.note ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message || '월별 장부 마감에 실패했습니다.');
  }
  return mapRow(data as unknown as MonthlyLedgerClosingRow);
}

export async function reopenMonthlyLedger(params: {
  organizationId: string;
  closingMonth: string;
  reason?: string;
}): Promise<MonthlyLedgerClosingRecord> {
  if (!isSupabaseConfigured()) {
    throw new Error('데이터베이스가 설정되지 않아 월별 장부 마감 해제를 처리할 수 없습니다.');
  }

  const client = getCoreClient();
  const { data, error } = await client.rpc('reopen_monthly_ledger', {
    p_organization_id: params.organizationId,
    p_closing_month: params.closingMonth,
    p_reason: params.reason ?? null,
  });

  if (error || !data) {
    throw new Error(error?.message || '월별 장부 마감 해제에 실패했습니다.');
  }
  return mapRow(data as unknown as MonthlyLedgerClosingRow);
}
