const OPEN_CONSULTATION_INQUIRIES_KEY = 'moa_open_consultation_inquiries';
const OPEN_CONSULTATION_RESERVATIONS_KEY = 'moa_open_consultation_reservations';
const OPEN_UNCHECKED_LESSONS_KEY = 'moa_open_unchecked_lessons';

export function requestOpenConsultationInquiries(): void {
  sessionStorage.setItem(OPEN_CONSULTATION_INQUIRIES_KEY, '1');
}

export function consumeOpenConsultationInquiries(): boolean {
  if (sessionStorage.getItem(OPEN_CONSULTATION_INQUIRIES_KEY) !== '1') return false;
  sessionStorage.removeItem(OPEN_CONSULTATION_INQUIRIES_KEY);
  return true;
}

export function requestOpenConsultationReservations(): void {
  sessionStorage.setItem(OPEN_CONSULTATION_RESERVATIONS_KEY, '1');
}

export function consumeOpenConsultationReservations(): boolean {
  if (sessionStorage.getItem(OPEN_CONSULTATION_RESERVATIONS_KEY) !== '1') return false;
  sessionStorage.removeItem(OPEN_CONSULTATION_RESERVATIONS_KEY);
  return true;
}

export function requestOpenUncheckedLessons(): void {
  sessionStorage.setItem(OPEN_UNCHECKED_LESSONS_KEY, '1');
}

export function consumeOpenUncheckedLessons(): boolean {
  if (sessionStorage.getItem(OPEN_UNCHECKED_LESSONS_KEY) !== '1') return false;
  sessionStorage.removeItem(OPEN_UNCHECKED_LESSONS_KEY);
  return true;
}

const PLACE_STUDENT_ON_TIMETABLE_KEY = 'moa_place_student_on_timetable';

export function requestPlaceStudentOnTimetable(studentId: string): void {
  if (!studentId) return;
  sessionStorage.setItem(PLACE_STUDENT_ON_TIMETABLE_KEY, studentId);
}

export function peekPlaceStudentOnTimetable(): string | null {
  return sessionStorage.getItem(PLACE_STUDENT_ON_TIMETABLE_KEY);
}

export function consumePlaceStudentOnTimetable(): string | null {
  const id = sessionStorage.getItem(PLACE_STUDENT_ON_TIMETABLE_KEY);
  if (!id) return null;
  sessionStorage.removeItem(PLACE_STUDENT_ON_TIMETABLE_KEY);
  return id;
}
