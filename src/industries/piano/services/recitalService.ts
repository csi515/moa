import { parentStorage } from '@/capabilities/parent/infrastructure/parentStorage';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { billingStorage } from '@/capabilities/billing/infrastructure/billingStorage';
import type { AcademyEvent, EventParticipantSummary } from '@/core/events';
import type { PerformanceVideo } from '@/core/lessons/types';
import {
  buildAchievementExportKey,
  partitionAchievementExportItems,
  type EventAchievementExportItem,
  type EventAchievementExportResult,
  type EventRepertoireOption,
} from '@/capabilities/event_contest_hub';
import { academyEventTypeToVideoType } from '../config/eventLabels';

const RESOURCE_TYPE_LABEL: Record<string, string> = {
  competition: '콩쿠르',
  repertoire: '레퍼토리',
  textbook: '교재',
  theory: '이론',
};

/**
 * 연주회·콩쿠르 도메인 서비스
 * UI → RecitalService → domain facade 계층 분리
 */
export const RecitalService = {
  getRecitalEvents(): AcademyEvent[] {
    return parentStorage.getRecitalEvents();
  },

  getEventById(eventId: string): AcademyEvent | undefined {
    return parentStorage.getEvents().find((e) => e.id === eventId);
  },

  saveEvent(event: Omit<AcademyEvent, 'id'> & { id?: string }): AcademyEvent {
    return parentStorage.saveEvent(event);
  },

  deleteEvent(eventId: string): boolean {
    return parentStorage.deleteEvent(eventId);
  },

  getParticipantSummaries(eventId: string): EventParticipantSummary[] {
    return parentStorage.getEventParticipantSummaries(eventId);
  },

  getVideosByEventId(eventId: string): PerformanceVideo[] {
    return parentStorage.getPerformanceVideosByEventId(eventId);
  },

  addParticipant(eventId: string, studentId: string): AcademyEvent | null {
    return parentStorage.addEventParticipant(eventId, studentId);
  },

  removeParticipant(eventId: string, studentId: string): AcademyEvent | null {
    return parentStorage.removeEventParticipant(eventId, studentId);
  },

  /**
   * 실제 수납 원장(IncomeEntry)에서 sourceType='recital', sourceId='<eventId>:<studentId>' 확인
   */
  getLedgerPaidStudentIds(eventId: string): ReadonlySet<string> {
    const paidIds = new Set<string>();
    const prefix = `${eventId}:`;
    const entries = billingStorage.getIncomeEntries() || [];
    for (const entry of entries) {
      if (entry.sourceType !== 'recital' || !entry.sourceId) continue;
      if (entry.sourceId.startsWith(prefix)) {
        const studentId = entry.sourceId.slice(prefix.length);
        if (studentId) paidIds.add(studentId);
      }
    }
    return paidIds;
  },

  getRepertoireOptions(): EventRepertoireOption[] {
    const songs = parentStorage.getSongs();
    const sorted = [...songs].sort((a, b) => {
      const rank = (type?: string) => (type === 'competition' ? 0 : type === 'repertoire' ? 1 : 2);
      const diff = rank(a.resourceType) - rank(b.resourceType);
      if (diff !== 0) return diff;
      return a.title.localeCompare(b.title, 'ko');
    });
    return sorted.map((song) => ({
      id: song.id,
      title: song.title,
      subtitle: song.composer && song.composer !== '미상' ? song.composer : undefined,
      category: song.resourceType ? RESOURCE_TYPE_LABEL[song.resourceType] : undefined,
    }));
  },

  getExportedAchievementKeys(eventId: string): ReadonlySet<string> {
    const keys = new Set<string>();
    const achievements = parentStorage.getAchievements();
    for (const ach of achievements) {
      const metaEventId = ach.metadata?.eventId;
      const metaEntryId = ach.metadata?.entryId;
      if (metaEventId === eventId && typeof metaEntryId === 'string' && metaEntryId) {
        keys.add(buildAchievementExportKey(eventId, metaEntryId));
      }
    }
    return keys;
  },

  exportAchievements(items: EventAchievementExportItem[]): EventAchievementExportResult {
    if (items.length === 0) return { createdCount: 0, skippedCount: 0 };
    const existingKeys = new Set<string>();
    for (const ach of parentStorage.getAchievements()) {
      const metaEventId = ach.metadata?.eventId;
      const metaEntryId = ach.metadata?.entryId;
      if (typeof metaEventId === 'string' && typeof metaEntryId === 'string') {
        existingKeys.add(buildAchievementExportKey(metaEventId, metaEntryId));
      }
    }
    const { toCreate, skippedCount } = partitionAchievementExportItems(items, existingKeys);
    for (const item of toCreate) {
      parentStorage.saveAchievement({
        studentId: item.studentId,
        type: item.eventType === 'competition' ? 'competition' : 'recital',
        title: item.eventTitle,
        eventDate: item.eventDate,
        result: item.result,
        songTitle: item.songTitle,
        memo: '연주회·콩쿠르 취합 보드에서 내보냄',
        metadata: {
          eventId: item.eventId,
          entryId: item.entryId,
          source: 'event_contest_hub',
        },
      });
    }
    return { createdCount: toCreate.length, skippedCount };
  },

  eventTypeToVideoType: academyEventTypeToVideoType,

  getActiveStudents() {
    return rosterStorage.getStudents().filter((s) => s.status === 'active');
  },
};
