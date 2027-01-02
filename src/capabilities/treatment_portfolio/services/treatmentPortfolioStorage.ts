import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  listGenericEntityRecords,
  saveGenericEntityRecord,
  type GenericEntitySupabaseClient,
} from '@/core/storage/genericEntityStorage';
import type { PortfolioStyleItem } from '../domain/treatmentPortfolioEngine';

const ENTITY_TYPE = 'treatment_portfolio_style';

function getClientOrUndefined(): GenericEntitySupabaseClient | undefined {
  return isSupabaseConfigured()
    ? (getCoreClient() as unknown as GenericEntitySupabaseClient)
    : undefined;
}

export async function listPortfolioStyles(
  organizationId: string
): Promise<{ styles: PortfolioStyleItem[]; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const records = await listGenericEntityRecords<PortfolioStyleItem>(organizationId, ENTITY_TYPE, {
    supabaseClient: client,
  });
  const styles = records
    .map((r) => ({ ...r.payload, id: r.payload?.id || r.id || '' }))
    .filter((item) => Boolean(item.id));
  return { styles, syncedToServer: Boolean(client) };
}

export async function savePortfolioStyle(
  organizationId: string,
  style: PortfolioStyleItem
): Promise<{ style: PortfolioStyleItem; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const saved = await saveGenericEntityRecord<PortfolioStyleItem>(
    {
      id: style.id,
      organizationId,
      entityType: ENTITY_TYPE,
      recordKey: style.id,
      payload: style,
    },
    client
  );
  return { style: saved.payload, syncedToServer: Boolean(client) };
}
