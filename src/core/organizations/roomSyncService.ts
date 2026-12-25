import { isSupabaseConfigured } from '@/lib/supabase';
import type { AcademyRoom } from '@/core/organizations/settingsTypes';
import { getConfiguredRooms } from '@/core/organizations/utils/academyRooms';
import { practiceRoomReservationService } from '@/core/customer/services/practiceRoomReservationService';

export interface RoomSyncResult {
  synced: number;
  skipped: boolean;
}

/**
 * 사업장 설정(settings.rooms)과 Supabase `practice_rooms` 마스터 테이블을
 * idempotent하게 동기화하는 단일 서비스.
 * 설정·온보딩 마법사 저장 시 호출해 연습실/강의실 목록의 이중화를 방지합니다.
 */
export const roomSyncService = {
  async syncRooms(
    organizationId: string | null | undefined,
    rooms: AcademyRoom[] | null | undefined
  ): Promise<RoomSyncResult> {
    if (!organizationId || !isSupabaseConfigured()) {
      return { synced: 0, skipped: true };
    }

    const configured = getConfiguredRooms({ rooms: rooms ?? [] });
    if (configured.length === 0) {
      return { synced: 0, skipped: false };
    }

    const existing = await practiceRoomReservationService
      .listRooms(organizationId)
      .catch(() => []);
    const existingNames = new Set(
      (existing || []).map((r) => String(r.name || '').trim()).filter(Boolean)
    );

    let synced = 0;
    for (const room of configured) {
      const cleanName = room.name.trim();
      if (!cleanName || existingNames.has(cleanName)) continue;

      try {
        await practiceRoomReservationService.upsertRoom({
          organizationId,
          name: cleanName,
        });
        existingNames.add(cleanName);
        synced += 1;
      } catch {
        // 동시 요청/중복 제약(409) 발생 시 다음 공간 동기화 계속 진행
      }
    }

    return { synced, skipped: false };
  },
};
