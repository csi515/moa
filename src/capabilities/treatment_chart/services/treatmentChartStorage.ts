import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  deleteGenericEntityRecord,
  listGenericEntityRecords,
  saveGenericEntityRecord,
  type GenericEntitySupabaseClient,
} from '@/core/storage/genericEntityStorage';
import type { NormalizedTreatmentEntry } from '../domain/treatmentChartEngine';

const ENTITY_TYPE = 'treatment_chart';

function getClientOrUndefined(): GenericEntitySupabaseClient | undefined {
  return isSupabaseConfigured() ? (getCoreClient() as unknown as GenericEntitySupabaseClient) : undefined;
}

export async function listTreatmentChartEntries(
  organizationId: string
): Promise<{ entries: NormalizedTreatmentEntry[]; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const records = await listGenericEntityRecords<NormalizedTreatmentEntry>(
    organizationId,
    ENTITY_TYPE,
    { supabaseClient: client }
  );
  const entries = records
    .map((r) => ({ ...r.payload, id: r.payload?.id || r.id || '' }))
    .filter((e) => Boolean(e.id));
  return { entries, syncedToServer: Boolean(client) };
}

export async function saveTreatmentChartEntry(
  organizationId: string,
  entry: NormalizedTreatmentEntry
): Promise<{ entry: NormalizedTreatmentEntry; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const saved = await saveGenericEntityRecord<NormalizedTreatmentEntry>(
    {
      id: entry.id,
      organizationId,
      entityType: ENTITY_TYPE,
      recordKey: entry.id,
      payload: entry,
    },
    client
  );
  return { entry: saved.payload, syncedToServer: Boolean(client) };
}

export async function deleteTreatmentChartEntry(
  organizationId: string,
  entryId: string
): Promise<boolean> {
  const client = getClientOrUndefined();
  return deleteGenericEntityRecord(organizationId, ENTITY_TYPE, entryId, client);
}
