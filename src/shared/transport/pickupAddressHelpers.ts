/** 셔틀 픽업·하원 방향 */
export type ShuttleDirection = 'pickup' | 'dropoff' | 'both';

/** 학생별 픽업·하원 주소 */
export interface PickupAddress {
  id: string;
  label: string;
  address: string;
  detail?: string;
  contactName?: string;
  contactPhone?: string;
  directions?: string;
  shuttleDirection: ShuttleDirection;
  isDefault?: boolean;
}

export function createPickupAddress(
  partial?: Partial<PickupAddress> & { isDefault?: boolean }
): PickupAddress {
  return {
    id: partial?.id || crypto.randomUUID(),
    label: partial?.label || '집',
    address: partial?.address || '',
    detail: partial?.detail,
    contactName: partial?.contactName,
    contactPhone: partial?.contactPhone,
    directions: partial?.directions,
    shuttleDirection: partial?.shuttleDirection || 'both',
    isDefault: partial?.isDefault ?? false,
  };
}

export function normalizePickupAddresses(addresses: PickupAddress[] | undefined): PickupAddress[] {
  if (!addresses?.length) return [];
  const list = addresses.map((a) => ({ ...a, id: a.id || crypto.randomUUID() }));
  if (!list.some((a) => a.isDefault) && list.length > 0) {
    list[0] = { ...list[0], isDefault: true };
  }
  return list;
}

export function sanitizePickupAddressesForSave(
  addresses: PickupAddress[],
  usesShuttleService: boolean
): PickupAddress[] | undefined {
  if (!usesShuttleService) return undefined;
  const cleaned = normalizePickupAddresses(
    addresses
      .map((a) => ({
        ...a,
        label: (a.label || '').trim() || '주소',
        address: (a.address || '').trim(),
        detail: a.detail?.trim() || undefined,
        contactName: a.contactName?.trim() || undefined,
        contactPhone: a.contactPhone?.trim() || undefined,
        directions: a.directions?.trim() || undefined,
      }))
      .filter((a) => a.address.length > 0)
  );
  return cleaned.length > 0 ? cleaned : undefined;
}
