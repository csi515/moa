export interface PublicChildEnrollmentPayload {
  studentName: string;
  birthDate?: string;
  gender?: 'M' | 'F' | '';
  school?: string;
  studentPhone?: string;
  parentName: string;
  relationship?: string;
  parentPhone: string;
  parentEmail?: string;
  address?: string;
  preferredTime?: string;
  notes?: string;
}

const JSON_START = '[MOA_ENROLLMENT_JSON]';
const JSON_END = '[/MOA_ENROLLMENT_JSON]';

export function serializeChildEnrollmentMessage(payload: PublicChildEnrollmentPayload): string {
  const genderLabel =
    payload.gender === 'M' ? '남' : payload.gender === 'F' ? '여' : '미선택';
  const summaryLines = [
    '[입학 인적사항 등록]',
    `• 자녀: ${payload.studentName.trim()}`,
    payload.birthDate ? `• 생년월일: ${payload.birthDate}` : '',
    `• 성별: ${genderLabel}`,
    payload.school?.trim() ? `• 학교: ${payload.school.trim()}` : '',
    payload.studentPhone?.trim() ? `• 자녀 연락처: ${payload.studentPhone.trim()}` : '',
    `• 보호자: ${payload.parentName.trim()} (${payload.relationship || '학부모'}) · ${payload.parentPhone.trim()}`,
    payload.parentEmail?.trim() ? `• 이메일: ${payload.parentEmail.trim()}` : '',
    payload.address?.trim() ? `• 주소: ${payload.address.trim()}` : '',
    payload.preferredTime?.trim() ? `• 희망 시간: ${payload.preferredTime.trim()}` : '',
    payload.notes?.trim() ? `• 특이사항: ${payload.notes.trim()}` : '',
  ].filter(Boolean);

  return `${summaryLines.join('\n')}\n${JSON_START}${JSON.stringify(payload)}${JSON_END}`;
}

export function parseChildEnrollmentMessage(
  rawMessage?: string | null,
): { payload: PublicChildEnrollmentPayload | null; cleanText: string } {
  if (!rawMessage) return { payload: null, cleanText: '' };
  const startIdx = rawMessage.indexOf(JSON_START);
  const endIdx = rawMessage.indexOf(JSON_END);
  if (startIdx === -1 || endIdx === -1 || endIdx <= startIdx) {
    return { payload: null, cleanText: rawMessage };
  }

  const jsonStr = rawMessage.slice(startIdx + JSON_START.length, endIdx).trim();
  const cleanText = `${rawMessage.slice(0, startIdx)}${rawMessage.slice(endIdx + JSON_END.length)}`.trim();

  try {
    const parsed = JSON.parse(jsonStr) as PublicChildEnrollmentPayload;
    if (!parsed || typeof parsed.studentName !== 'string') {
      return { payload: null, cleanText };
    }
    return { payload: parsed, cleanText };
  } catch {
    return { payload: null, cleanText };
  }
}
