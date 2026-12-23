import { parseChildEnrollmentMessage } from '@/core/public/childEnrollmentPayload';

/**
 * 신규 상담(CRM Lead) 데이터를 원생 등록(Student Form) 초안으로 변환하는 순수 매퍼
 */

export interface ConsultationLeadData {
  consultationId?: string;
  studentName?: string;
  parentName?: string;
  phone?: string;
  coursePreference?: string;
  content?: string;
  notes?: string;
  preferredDays?: string[];
  preferredTime?: string;
}

export interface StudentDraftFromConsultation {
  id: '';
  name: string;
  birthDate?: string;
  gender?: 'M' | 'F' | '';
  school?: string;
  address?: string;
  phone: string;
  parentName: string;
  parentPhone: string;
  level: string;
  specialNotes: string;
  memo: string;
  consultationId?: string;
}

/**
 * 상담 데이터에서 적절한 커리큘럼 레벨 추론
 * 예: '바이엘', '체르니', '어드벤쳐', '소나티네', '유아', '성인' 등
 */
export function inferStudentLevelFromCourse(course?: string, notes?: string): string {
  const text = `${course || ''} ${notes || ''}`.toLowerCase();

  if (text.includes('체르니') || text.includes('소나티네') || text.includes('중급')) {
    return '중급';
  }
  if (text.includes('고급') || text.includes('전공') || text.includes('입시') || text.includes('콩쿠르')) {
    return '고급';
  }
  if (text.includes('어드벤쳐') || text.includes('바이엘') || text.includes('기초') || text.includes('초급')) {
    return '초급';
  }
  return '기초';
}

export function mapConsultationToStudentDraft(
  lead: ConsultationLeadData
): StudentDraftFromConsultation {
  const { payload, cleanText } = parseChildEnrollmentMessage(lead.notes || lead.content);
  const studentName = (
    payload?.studentName ||
    lead.studentName ||
    lead.parentName ||
    '신규 고객'
  ).trim();
  const parentName = (
    payload?.parentName ||
    lead.parentName ||
    lead.studentName ||
    ''
  ).trim();
  const parentPhone = (payload?.parentPhone || lead.phone || '').trim();
  const studentPhone = (payload?.studentPhone || '').trim();
  const rawContent = cleanText || lead.content || lead.notes || '';
  const level = inferStudentLevelFromCourse(lead.coursePreference, payload?.notes || rawContent);

  const notesText = [
    lead.coursePreference ? `• 희망 과정: ${lead.coursePreference}` : '',
    payload?.preferredTime ? `• 희망 시간: ${payload.preferredTime}` : '',
    payload?.notes ? `• 특이사항: ${payload.notes}` : rawContent ? `• 상담 내용: ${rawContent}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    id: '',
    name: studentName,
    birthDate: payload?.birthDate || '',
    gender: payload?.gender || '',
    school: payload?.school || '',
    address: payload?.address || '',
    phone: studentPhone,
    parentName,
    parentPhone,
    level,
    specialNotes: notesText ? `[상담 연동]\n${notesText}` : '',
    memo: '',
    consultationId: lead.consultationId,
  };
}
