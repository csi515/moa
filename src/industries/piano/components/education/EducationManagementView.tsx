import React, { useMemo } from 'react';
import { DESKTOP_CONTAINERS } from '@/shared/styles/density';
import { useApp } from '@/context/AppContext';
import { StorageService } from '@/services/storage';
import {
  CurriculumEducationView,
  type CurriculumEducationDeps,
} from '@/capabilities/curriculum_progress';

type EduSection = 'curriculum' | 'assignments' | 'achievements' | 'reports';

export const CurriculumManagementView: React.FC = () => (
  <EducationSectionView section="curriculum" />
);

export const AssignmentsManagementView: React.FC = () => (
  <EducationSectionView section="assignments" />
);

export const AchievementsManagementView: React.FC = () => (
  <EducationSectionView section="achievements" />
);

export const ReportsManagementView: React.FC = () => (
  <EducationSectionView section="reports" />
);

function EducationSectionView({ section }: { section: EduSection }) {
  const { showToast, triggerRefresh, currentUser } = useApp();

  const deps = useMemo<CurriculumEducationDeps>(
    () => ({
      showToast,
      triggerRefresh,
      currentUserId: currentUser?.id,
      seedDefaultCurriculum: () => StorageService.seedDefaultCurriculum(),
      getCustomers: () => StorageService.getStudents(),
      getCurriculumLevels: () => StorageService.getCurriculumLevels(),
      getCurriculumItems: () => StorageService.getCurriculumItems(),
      getCurriculumProgress: (studentId) => StorageService.getCurriculumProgress(studentId),
      saveCurriculumProgress: (entry) => StorageService.saveCurriculumProgress(entry),
      getCurrentWeekStart: () => StorageService.getCurrentWeekStart(),
      getWeeklyAssignments: (studentId) => StorageService.getWeeklyAssignments(studentId),
      saveWeeklyAssignment: (entry) =>
        StorageService.saveWeeklyAssignment(entry as Parameters<typeof StorageService.saveWeeklyAssignment>[0]),
      getAchievements: (studentId) => StorageService.getAchievements(studentId),
      saveAchievement: (entry) => StorageService.saveAchievement(entry),
      getLearningReports: (studentId) => StorageService.getLearningReports(studentId),
      generateLearningReport: (studentId, yearMonth, staffId) =>
        StorageService.generateLearningReport(studentId, yearMonth, staffId),
      saveLearningReport: (entry) =>
        StorageService.saveLearningReport(entry as Parameters<typeof StorageService.saveLearningReport>[0]),
      publishLearningReport: (id) => StorageService.publishLearningReport(id),
    }),
    [showToast, triggerRefresh, currentUser?.id]
  );

  return (
    <div className={DESKTOP_CONTAINERS.wide}>
      <CurriculumEducationView section={section} deps={deps} />
    </div>
  );
}
