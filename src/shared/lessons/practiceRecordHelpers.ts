export interface PracticeRecordRowLike {
  id: string;
  customer_id: string;
  practice_date: string;
  minutes: number;
  song_title: string;
  textbook?: string | null;
  page?: string | null;
  homework?: string | null;
  teacher_evaluation?: string | null;
  difficulty_part?: string | null;
  next_assignment?: string | null;
  created_at?: string | null;
  metadata?: unknown;
}

export interface NormalizedPracticeRecord {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  minutes: number;
  songTitle: string;
  textbook?: string;
  page?: string;
  homework?: string;
  teacherEvaluation?: string;
  difficultyPart?: string;
  nextAssignment?: string;
  source?: string;
  staffReviewed?: boolean;
  staffReviewedAt?: string;
  staffReviewNote?: string;
  createdAt?: string;
}

/**
 * piano.practice_records DB 행을 UI 표준 연습 기록으로 변환하는 단일 매퍼 (SSOT).
 */
export function mapPracticeRecordRow(
  row: PracticeRecordRowLike,
  studentName: string = '알 수 없음'
): NormalizedPracticeRecord {
  const meta =
    row.metadata && typeof row.metadata === 'object'
      ? (row.metadata as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    studentId: row.customer_id,
    studentName,
    date: row.practice_date,
    minutes: Number(row.minutes) || 0,
    songTitle: row.song_title,
    textbook: row.textbook || undefined,
    page: row.page || undefined,
    homework: row.homework || undefined,
    teacherEvaluation: row.teacher_evaluation || undefined,
    difficultyPart: row.difficulty_part || undefined,
    nextAssignment: row.next_assignment || undefined,
    source: (meta.source as string | undefined) || 'parent',
    staffReviewed: Boolean(meta.staffReviewed),
    staffReviewedAt: meta.staffReviewedAt as string | undefined,
    staffReviewNote: meta.staffReviewNote as string | undefined,
    createdAt: row.created_at || undefined,
  };
}

export function sumPracticeMinutes(records: readonly { minutes?: number | null }[]): number {
  return records.reduce((sum, r) => sum + (Number(r.minutes) || 0), 0);
}
