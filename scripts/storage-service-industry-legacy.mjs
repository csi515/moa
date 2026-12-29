/**
 * Industry 파일이 mega-facade `@/services/storage`를 쓰는 현재 스냅샷.
 * 이미 있는 파일만 인정한다. 새 Industry 파일에 StorageService를 넣으면 즉시 실패.
 * 이전하면 이 목록에서 뺀다.
 */
export const STORAGE_SERVICE_INDUSTRY_LEGACY_REASON =
  'LEGACY StorageService — 신규 Industry는 domain/care facade';

export const STORAGE_SERVICE_INDUSTRY_LEGACY_FILES = new Set([
  'src/industries/daycare/care/dailyClose.ts',
  'src/industries/piano/components/attendance/pianoAttendanceHelpers.ts',
  'src/industries/piano/components/attendance/usePianoDayAttendanceMaps.ts',
  'src/industries/piano/components/attendance/usePianoExpectedDay.ts',
  'src/industries/piano/components/dashboard/director/useDirectorDashboard.ts',
  'src/industries/piano/components/dashboard/director/useDirectorTodayDashboard.ts',
  'src/industries/piano/components/dashboard/useStaffDashboardData.ts',
  'src/industries/piano/components/education/EducationManagementView.tsx',
  'src/industries/piano/components/lessons/TodayLessonView.tsx',
  'src/industries/piano/components/makeup/MakeupManagementView.tsx',
  'src/industries/piano/components/dashboard/director/DirectorInteractiveOnboardingWizard.tsx',
  'src/industries/piano/components/schedule/pianoTimetablePlacement.ts',
  'src/industries/piano/components/textbooks/TextbookManagementView.tsx',
  'src/industries/piano/hooks/usePianoOnboardingUi.ts',
  'src/industries/piano/services/lessonCurriculumSync.ts',
  'src/industries/piano/services/lessonHomeworkSync.ts',
  'src/industries/piano/services/pinDayAttendanceSync.ts',
  'src/industries/skin/services/skinRetailCatalogMigrate.ts',
  'src/industries/skin/services/skinRetailService.ts',
]);
