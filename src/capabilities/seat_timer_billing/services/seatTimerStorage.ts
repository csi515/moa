import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import {
  listGenericEntityRecords,
  saveGenericEntityRecord,
  type GenericEntitySupabaseClient,
} from '@/core/storage/genericEntityStorage';
import type { SeatTimerSlot } from '../domain/seatTimerBillingEngine';

const ENTITY_TYPE = 'seat_timer_slot';

function getClientOrUndefined(): GenericEntitySupabaseClient | undefined {
  return isSupabaseConfigured()
    ? (getCoreClient() as unknown as GenericEntitySupabaseClient)
    : undefined;
}

export async function listSeatTimerSlots(
  organizationId: string
): Promise<{ slots: SeatTimerSlot[]; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const records = await listGenericEntityRecords<SeatTimerSlot>(organizationId, ENTITY_TYPE, {
    supabaseClient: client,
  });
  const slots = records
    .map((r) => ({ ...r.payload, id: r.payload?.id || r.id || '' }))
    .filter((slot) => Boolean(slot.id));
  return { slots, syncedToServer: Boolean(client) };
}

export async function saveSeatTimerSlot(
  organizationId: string,
  slot: SeatTimerSlot
): Promise<{ slot: SeatTimerSlot; syncedToServer: boolean }> {
  const client = getClientOrUndefined();
  const saved = await saveGenericEntityRecord<SeatTimerSlot>(
    {
      id: slot.id,
      organizationId,
      entityType: ENTITY_TYPE,
      recordKey: slot.id,
      payload: slot,
    },
    client
  );
  return { slot: saved.payload, syncedToServer: Boolean(client) };
}
