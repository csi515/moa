import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { Json } from '@/lib/supabase/database.types';
import type {
  ConvertedPassRecord,
  StampBoard,
  StampRewardCoupon,
} from '@/capabilities/loyalty_stamp/domain/loyaltyStampEngine';

export interface LoyaltyStampPersistedState {
  boards: StampBoard[];
  coupons: StampRewardCoupon[];
  convertedPasses: ConvertedPassRecord[];
}

const LOYALTY_STAMP_STORAGE_PREFIX = 'moa_loyalty_stamps_';

function storageKeyForOrg(organizationId: string): string {
  return `${LOYALTY_STAMP_STORAGE_PREFIX}${organizationId}`;
}

export function loadLoyaltyStampState(organizationId: string | null | undefined): LoyaltyStampPersistedState {
  if (!organizationId || typeof window === 'undefined') {
    return { boards: [], coupons: [], convertedPasses: [] };
  }
  try {
    const raw = window.localStorage.getItem(storageKeyForOrg(organizationId));
    if (!raw) return { boards: [], coupons: [], convertedPasses: [] };
    const parsed = JSON.parse(raw) as Partial<LoyaltyStampPersistedState>;
    return {
      boards: Array.isArray(parsed.boards) ? parsed.boards : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : [],
      convertedPasses: Array.isArray(parsed.convertedPasses) ? parsed.convertedPasses : [],
    };
  } catch {
    return { boards: [], coupons: [], convertedPasses: [] };
  }
}

export function saveLoyaltyStampStateLocal(
  organizationId: string | null | undefined,
  state: LoyaltyStampPersistedState
): void {
  if (!organizationId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(storageKeyForOrg(organizationId), JSON.stringify(state));
  } catch {
    /* ignore storage quota error */
  }
}

export async function syncCustomerLoyaltyMetadata(params: {
  organizationId: string;
  customerId: string;
  existingMetadata?: Record<string, unknown> | null;
  board: StampBoard;
  coupons: StampRewardCoupon[];
}): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const client = getCoreClient();
    const baseMeta =
      params.existingMetadata && typeof params.existingMetadata === 'object'
        ? { ...params.existingMetadata }
        : {};
    const nextMeta = {
      ...baseMeta,
      loyalty_stamp: {
        board: params.board,
        coupons: params.coupons.filter((c) => c.customerId === params.customerId),
        updatedAt: new Date().toISOString(),
      },
    };
    const serialized = JSON.parse(JSON.stringify(nextMeta)) as Json;
    const { error } = await client
      .from('customers')
      .update({ metadata: serialized })
      .eq('organization_id', params.organizationId)
      .eq('id', params.customerId);
    return !error;
  } catch {
    return false;
  }
}
