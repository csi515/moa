import type {
  AttendanceRecord,
  AcademyEvent,
  Expense,
  LessonRecord,
  PerformanceVideo,
  PracticeRecord,
  Song,
  Student,
  Textbook,
  TextbookInventoryTransaction,
  TextbookPayment,
  TextbookSale,
} from '../../../../types';
import type {
  Json,
  PaymentMethod as DbPaymentMethod,
  PianoAttendanceStatus,
  PianoInventoryTransactionType,
  PianoTextbookPaymentStatus,
} from '../../../../lib/supabase/database.types';


// ─── Events ───────────────────────────────────────────────────────

export function eventToPianoRow(event: AcademyEvent, organizationId: string) {
  const baseMeta =
    event.metadata && typeof event.metadata === 'object' && !Array.isArray(event.metadata)
      ? event.metadata
      : {};
  return {
    id: event.id,
    organization_id: organizationId,
    title: event.title,
    start_date: event.startDate,
    end_date: event.endDate || null,
    event_type: event.type,
    description: event.description || null,
    color: event.color || null,
    metadata: {
      ...baseMeta,
      participantIds: event.participantIds || [],
      participationFee: event.participationFee || 0,
    } as Json,
  };
}

export function pianoRowToEvent(row: {
  id: string;
  title: string;
  start_date: string;
  end_date: string | null;
  event_type: string;
  description: string | null;
  color: string | null;
  metadata?: Json;
}): AcademyEvent {
  const metaObj =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as Record<string, unknown>)
      : {};
  const participantIds = Array.isArray(metaObj.participantIds)
    ? metaObj.participantIds.map(String)
    : [];
  const rawFee = Number(metaObj.participationFee);
  return {
    id: row.id,
    title: row.title,
    startDate: row.start_date,
    endDate: row.end_date || undefined,
    type: row.event_type as AcademyEvent['type'],
    description: row.description || undefined,
    color: row.color || undefined,
    participantIds,
    participationFee: Number.isFinite(rawFee) && rawFee > 0 ? rawFee : undefined,
    metadata: Object.keys(metaObj).length > 0 ? { ...metaObj } : undefined,
  };
}

