import { formatBirthDateWithAge } from '@/shared/utils/localDate';

export interface StudentReportTarget {
  id: string;
  name: string;
  birthDate?: string;
  phone?: string;
  level?: string;
  teacherName?: string;
  school?: string;
  grade?: string;
  status?: string;
}

export interface StudentGrowthReportData {
  studentName: string;
  birthDate?: string;
  period: string;
  instructorName: string;
  attendanceRate: number | null;
  totalLessons: number | null;
  attendedLessons: number | null;
  practiceHours: number | null;
  currentLevel: string;
  completedSongs: string[];
  practicingSongs: string[];
  teacherComment: string;
  academyName: string;
}

export function buildGrowthReportData(
  student: StudentReportTarget,
  options?: {
    period?: string;
    academyName?: string;
    instructorName?: string;
    attendanceRate?: number | null;
    totalLessons?: number | null;
    attendedLessons?: number | null;
    practiceHours?: number | null;
    completedSongs?: string[];
    practicingSongs?: string[];
    teacherComment?: string;
  }
): StudentGrowthReportData {
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();

  const totalLessons = options?.totalLessons ?? null;
  const attendedLessons = options?.attendedLessons ?? null;
  const attendanceRate =
    options?.attendanceRate !== undefined
      ? options.attendanceRate
      : totalLessons && totalLessons > 0 && attendedLessons !== null
      ? Math.round((attendedLessons / totalLessons) * 100)
      : null;

  return {
    studentName: student.name,
    birthDate: formatBirthDateWithAge(student.birthDate) || '미등록',
    period: options?.period || `${currentYear}년 ${currentMonth}월호`,
    instructorName: options?.instructorName || student.teacherName || '담당 강사',
    attendanceRate,
    totalLessons,
    attendedLessons,
    practiceHours: options?.practiceHours ?? null,
    currentLevel: student.level || '미지정',
    completedSongs: options?.completedSongs ?? [],
    practicingSongs: options?.practicingSongs ?? [],
    teacherComment: options?.teacherComment ?? '',
    academyName: options?.academyName || '모아 교육 센터',
  };
}
