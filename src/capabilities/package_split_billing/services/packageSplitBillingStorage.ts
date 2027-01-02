import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  deleteGenericEntityRecord,
  listGenericEntityRecords,
  saveGenericEntityRecord,
  type GenericEntitySupabaseClient,
} from '@/core/storage/genericEntityStorage';
import type { SoldPackageContract } from '../domain/packageSplitBillingEngine';

const ENTITY_TYPE = 'package_split_contract';

function getClientOrUndefined(): GenericEntitySupabaseClient | undefined {
  return isSupabaseConfigured() ? (getCoreClient() as unknown as GenericEntitySupabaseClient) : undefined;
}

export async function listPackageSplitContracts(
  organizationId: string
): Promise<{ contracts: SoldPackageContract[]; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const records = await listGenericEntityRecords<SoldPackageContract>(
    organizationId,
    ENTITY_TYPE,
    { supabaseClient: client }
  );
  const contracts = records
    .map((r) => ({ ...r.payload, id: r.payload?.id || r.id || '' }))
    .filter((c) => Boolean(c.id));
  return { contracts, syncedToServer: Boolean(client) };
}

export async function savePackageSplitContract(
  organizationId: string,
  contract: SoldPackageContract
): Promise<{ contract: SoldPackageContract; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const saved = await saveGenericEntityRecord<SoldPackageContract>(
    {
      id: contract.id,
      organizationId,
      entityType: ENTITY_TYPE,
      recordKey: contract.id,
      payload: contract,
    },
    client
  );
  return { contract: saved.payload, syncedToServer: Boolean(client) };
}

export async function deletePackageSplitContract(
  organizationId: string,
  contractId: string
): Promise<boolean> {
  const client = getClientOrUndefined();
  return deleteGenericEntityRecord(organizationId, ENTITY_TYPE, contractId, client);
}
