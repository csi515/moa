import React, { useEffect, useMemo, useState } from 'react';
import { usePermissions } from '@/core/auth/usePermissions';
import { useTerminology } from '@/core/terminology';
import { useStaffScope } from '@/hooks/useStaffScope';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { PageHeader, FilterBar } from '@/shared/components';
import { formatCurrency } from '@/utils/formatters';
import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';

export type AchievementType = 'exam' | 'competition' | 'certificate' | 'grade' | 'recital' | 'other';
export type AssignmentStatus = 'draft' | 'assigned' | 'submitted' | 'reviewed';
export type CurriculumProgressStatus = 'not_started' | 'in_progress' | 'completed';

export interface EducationCustomerSummary {
  id: string;
  name: string;
  level?: string;
  teacherId?: string;
  status?: string;
}

export interface CurriculumLevelItem {
  id: string;
  name: string;
}

export interface CurriculumItemEntry {
  id: string;
  levelId: string;
  title: string;
}

export interface CurriculumProgressEntry {
  studentId: string;
  curriculumItemId: string;
  status: CurriculumProgressStatus;
  completedAt?: string;
}

export interface WeeklyAssignmentEntry {
  id: string;
  studentId: string;
  weekStart: string;
  title: string;
  status: AssignmentStatus;
  publishedAt?: string;
  items: Array<{
    id: string;
    assignmentId: string;
    songTitle: string;
    instructions: string;
    targetMinutes: number;
    sortOrder: number;
    parentConfirmed: boolean;
    completed: boolean;
  }>;
}

export interface AchievementEntry {
  id: string;
  studentId: string;
  type: AchievementType;
  title: string;
  result: string;
  eventDate: string;
}

export interface LearningReportEntry {
  id: string;
  studentId: string;
  yearMonth: string;
  summary?: string;
  strengths?: string;
  improvements?: string;
  goalsNextMonth?: string;
  publishedAt?: string;
  attendanceRate?: number;
  practiceMinutes?: number;
  status?: string;
}

export interface CurriculumEducationDeps {
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  triggerRefresh: () => void;
  currentUserId?: string;
  seedDefaultCurriculum: () => void;
  getCustomers: () => EducationCustomerSummary[];
  getCurriculumLevels: () => CurriculumLevelItem[];
  getCurriculumItems: () => CurriculumItemEntry[];
  getCurriculumProgress: (studentId: string) => CurriculumProgressEntry[];
  saveCurriculumProgress: (entry: CurriculumProgressEntry) => void;
  getCurrentWeekStart: () => string;
  getWeeklyAssignments: (studentId: string) => WeeklyAssignmentEntry[];
  saveWeeklyAssignment: (entry: Omit<WeeklyAssignmentEntry, 'id'> & { id?: string }) => void;
  getAchievements: (studentId: string) => AchievementEntry[];
  saveAchievement: (entry: Omit<AchievementEntry, 'id'>) => void;
  getLearningReports: (studentId: string) => LearningReportEntry[];
  generateLearningReport: (studentId: string, yearMonth: string, staffId?: string) => Omit<LearningReportEntry, 'id'> & { id?: string };
  saveLearningReport: (entry: Omit<LearningReportEntry, 'id'> & { id?: string }) => void;
  publishLearningReport: (id: string) => void;
}
import { todayIsoLocal, yearMonthLocal } from '@/shared/utils/localDate';
import {
  BookOpen,
  BookOpenCheck,
  Award,
  FileText,
  Plus,
  CheckCircle2,
  Send,
} from 'lucide-react';

type EduSection = 'curriculum' | 'assignments' | 'achievements' | 'reports';

export function CurriculumEducationView({ section, deps }: { section: EduSection; deps: CurriculumEducationDeps }) {
  const { showToast, triggerRefresh, currentUserId, seedDefaultCurriculum, getCustomers } = deps;
  const { isAdmin } = usePermissions();
  const { scopeStudents } = useStaffScope();
  const studentsRefreshKey = useStorageRefresh('students');
  const students = useMemo(
    () => scopeStudents(getCustomers().filter((s) => !s.status || s.status === 'active') as Parameters<typeof scopeStudents>[0]) as EducationCustomerSummary[],
    [getCustomers, scopeStudents, studentsRefreshKey]
  );

  React.useEffect(() => {
    seedDefaultCurriculum();
  }, [seedDefaultCurriculum]);

  const [selectedStudentId, setSelectedStudentId] = useState(students[0]?.id || '');

  useEffect(() => {
    if (students.length === 0) {
      if (selectedStudentId !== '') setSelectedStudentId('');
      return;
    }
    if (!selectedStudentId || !students.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(students[0].id);
    }
  }, [students, selectedStudentId]);

  const titles: Record<EduSection, string> = {
    curriculum: '커리큘럼·진도 관리',
    assignments: '주간 과제 관리',
    achievements: '시험·콩쿠르·등급',
    reports: '학습 리포트',
  };

  const { t } = useTerminology();
  const customerWord = t('customer.singular', '고객');
  const sectionDescriptions: Record<EduSection, string> = {
    curriculum: `${customerWord}별 교재와 진도 상태를 체계적으로 점검하고 관리합니다`,
    assignments: `${customerWord}에게 부여된 연습 과제와 제출 상태를 확인합니다`,
    achievements: `콩쿠르 입상, 급수 시험 등 ${customerWord}의 교육 성과를 기록합니다`,
    reports: '학부모에게 전달할 월별 교육 리포트를 작성하고 공유합니다',
  };

  const sectionIcons: Record<EduSection, React.ReactNode> = {
    curriculum: <BookOpen className="w-6 h-6" />,
    assignments: <BookOpenCheck className="w-6 h-6" />,
    achievements: <Award className="w-6 h-6" />,
    reports: <FileText className="w-6 h-6" />,
  };

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 pb-4">
      <PageHeader
        icon={sectionIcons[section]}
        title={titles[section]}
        description={sectionDescriptions[section]}
      />

      {students.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-bold text-slate-700">담당 학생이 없습니다</p>
          <p className="text-xs text-slate-500 mt-1">원장이 학생의 담당 선생님을 지정하면 여기에 표시됩니다.</p>
        </div>
      ) : (
      <FilterBar>
      <select
        value={selectedStudentId}
        onChange={(e) => setSelectedStudentId(e.target.value)}
        className="px-4 py-2 min-h-[44px] text-sm bg-slate-50 border border-slate-200 rounded-xl font-bold focus:bg-white focus:outline-none"
      >
        {students.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} ({s.level})
          </option>
        ))}
      </select>
      </FilterBar>
      )}

      {selectedStudentId && section === 'curriculum' && (
        <CurriculumPanel studentId={selectedStudentId} deps={deps} onRefresh={triggerRefresh} />
      )}
      {selectedStudentId && section === 'assignments' && (
        <AssignmentsPanel studentId={selectedStudentId} deps={deps} onRefresh={triggerRefresh} />
      )}
      {selectedStudentId && section === 'achievements' && (
        <AchievementsPanel studentId={selectedStudentId} deps={deps} onRefresh={triggerRefresh} />
      )}
      {selectedStudentId && section === 'reports' && (
        <ReportsPanel
          studentId={selectedStudentId}
          staffId={currentUserId}
          canPublish={isAdmin}
          deps={deps}
          onRefresh={triggerRefresh}
        />
      )}
    </div>
  );
}

function CurriculumPanel({
  studentId,
  deps,
  onRefresh,
}: {
  studentId: string;
  deps: CurriculumEducationDeps;
  onRefresh: () => void;
}) {
  const { showToast, getCustomers, getCurriculumLevels, getCurriculumItems, getCurriculumProgress, saveCurriculumProgress } = deps;
  const student = getCustomers().find((s) => s.id === studentId);
  const levels = getCurriculumLevels();
  const items = getCurriculumItems();
  const progress = getCurriculumProgress(studentId);
  const level = levels.find((l) => l.name === student?.level) || levels[0];
  const levelItems = level ? items.filter((i) => i.levelId === level.id) : [];

  const toggleProgress = (itemId: string, current?: CurriculumProgressStatus) => {
    const next: CurriculumProgressStatus =
      current === 'completed' ? 'not_started' : current === 'in_progress' ? 'completed' : 'in_progress';
    saveCurriculumProgress({
      studentId,
      curriculumItemId: itemId,
      status: next,
      completedAt: next === 'completed' ? new Date().toISOString() : undefined,
    });
    showToast('진도가 업데이트되었습니다.', 'success');
    onRefresh();
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4">
      <h3 className="font-bold text-sm mb-3">{level?.name || student?.level} 표준 곡목</h3>
      {levelItems.map((item) => {
        const prog = progress.find((p) => p.curriculumItemId === item.id);
        const status = prog?.status || 'not_started';
        return (
          <Button variant="ghost"
            key={item.id}
            onClick={() => toggleProgress(item.id, status)}
            className="w-full flex items-center gap-3 py-2.5 border-b border-slate-50 text-left hover:bg-slate-50 rounded-lg px-2"
          >
            <CheckCircle2 className={`w-5 h-5 ${status === 'completed' ? 'text-emerald-500' : 'text-slate-300'}`} />
            <div>
              <p className={`text-sm font-semibold ${status === 'completed' ? 'text-slate-400 line-through' : ''}`}>
                {item.title}
              </p>
              <p className="text-[10px] text-slate-400">
                {status === 'completed' ? '완료' : status === 'in_progress' ? '진행 중' : '미시작'}
              </p>
            </div>
          </Button>
        );
      })}
      {levelItems.length === 0 && <p className="text-sm text-slate-400 text-center py-4">커리큘럼 항목이 없습니다.</p>}
    </div>
  );
}

function AssignmentsPanel({
  studentId,
  deps,
  onRefresh,
}: {
  studentId: string;
  deps: CurriculumEducationDeps;
  onRefresh: () => void;
}) {
  const { showToast, getCurrentWeekStart, getWeeklyAssignments, saveWeeklyAssignment } = deps;
  const weekStart = getCurrentWeekStart();
  const [songTitle, setSongTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [targetMinutes, setTargetMinutes] = useState(30);

  const existing = getWeeklyAssignments(studentId).find((a) => a.weekStart === weekStart);

  const handleCreate = () => {
    if (!songTitle.trim()) {
      showToast('곡명을 입력해주세요.');
      return;
    }
    const items = existing?.items || [];
    const newItem = {
      id: crypto.randomUUID(),
      assignmentId: existing?.id || '',
      songTitle: songTitle.trim(),
      instructions: instructions.trim() || `${songTitle} 연습`,
      targetMinutes,
      sortOrder: items.length,
      parentConfirmed: false,
      completed: false,
    };
    saveWeeklyAssignment({
      ...(existing ? { id: existing.id } : {}),
      studentId,
      weekStart,
      title: `${weekStart} 주간 과제`,
      status: 'assigned' as AssignmentStatus,
      publishedAt: new Date().toISOString(),
      items: [...items, newItem],
    });
    setSongTitle('');
    setInstructions('');
    showToast('과제가 등록되었습니다.', 'success');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-sm mb-3">이번 주 과제 추가 ({weekStart})</h3>
        <div className="space-y-3">
          <Input
            value={songTitle}
            onChange={(e) => setSongTitle(e.target.value)}
            placeholder="곡명 (예: 체르니 30-15)"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
          <Input
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="과제 설명 (예: 하루 30분, 16-20마디 집중)"
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500">목표 연습(분/일)</span>
            <Input
              type="number"
              value={targetMinutes}
              onChange={(e) => setTargetMinutes(Number(e.target.value))}
              className="w-20 px-2 py-1 text-sm border rounded-lg"
            />
          </div>
          <Button variant="ghost"
            onClick={handleCreate}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl flex items-center gap-1"
          >
            <Plus className="w-4 h-4" /> 과제 추가
          </Button>
        </div>
      </div>

      {existing && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <h3 className="font-bold text-sm mb-2">등록된 과제 ({existing.items.length}개)</h3>
          {existing.items.map((it) => (
            <div key={it.id} className="py-2 border-b border-slate-50 text-sm">
              <p className="font-bold">{it.songTitle}</p>
              <p className="text-xs text-slate-500">{it.instructions}</p>
              <p className="text-xs mt-1">
                {it.parentConfirmed ? '✅ 학부모 확인됨' : '⏳ 확인 대기'}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AchievementsPanel({
  studentId,
  deps,
  onRefresh,
}: {
  studentId: string;
  deps: CurriculumEducationDeps;
  onRefresh: () => void;
}) {
  const { showToast, getAchievements, saveAchievement } = deps;
  const [title, setTitle] = useState('');
  const [type, setType] = useState<AchievementType>('exam');
  const [result, setResult] = useState('');
  const [eventDate, setEventDate] = useState(todayIsoLocal);
  const achievements = getAchievements(studentId);

  const handleAdd = () => {
    if (!title.trim()) return;
    saveAchievement({ studentId, type, title: title.trim(), result, eventDate });
    setTitle('');
    setResult('');
    showToast('성취 기록이 추가되었습니다.', 'success');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="font-bold text-sm">성취 기록 추가</h3>
        <select value={type} onChange={(e) => setType(e.target.value as AchievementType)} className="w-full px-3 py-2 text-sm border rounded-xl">
          <option value="exam">시험/급수</option>
          <option value="competition">콩쿠르</option>
          <option value="certificate">자격증</option>
          <option value="grade">등급</option>
          <option value="recital">연주회</option>
          <option value="other">기타</option>
        </select>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="제목 (예: ABRSM Grade 3 Piano)" className="w-full px-3 py-2 text-sm border rounded-xl" />
        <Input value={result} onChange={(e) => setResult(e.target.value)} placeholder="결과 (예: Distinction, 2등)" className="w-full px-3 py-2 text-sm border rounded-xl" />
        <Input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="w-full px-3 py-2 text-sm border rounded-xl" />
        <Button variant="ghost" onClick={handleAdd} className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl">추가</Button>
      </div>
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        {achievements.map((a) => (
          <div key={a.id} className="py-2 border-b border-slate-50 text-sm">
            <p className="font-bold">{a.title}</p>
            <p className="text-xs text-slate-500">{a.eventDate} · {a.result}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReportsPanel({
  studentId,
  staffId,
  canPublish,
  deps,
  onRefresh,
}: {
  studentId: string;
  staffId?: string;
  canPublish: boolean;
  deps: CurriculumEducationDeps;
  onRefresh: () => void;
}) {
  const { showToast, getLearningReports, generateLearningReport, saveLearningReport, publishLearningReport } = deps;
  const yearMonth = yearMonthLocal();
  const reports = getLearningReports(studentId);
  const [strengths, setStrengths] = useState('');
  const [improvements, setImprovements] = useState('');
  const [goals, setGoals] = useState('');

  const handleGenerate = () => {
    const report = generateLearningReport(studentId, yearMonth, staffId);
    saveLearningReport({
      ...report,
      strengths,
      improvements,
      goalsNextMonth: goals,
    });
    setStrengths('');
    setImprovements('');
    setGoals('');
    showToast('리포트 초안이 생성되었습니다.', 'success');
    onRefresh();
  };

  const handlePublish = (id: string) => {
    publishLearningReport(id);
    showToast('학부모에게 공개되었습니다.', 'success');
    onRefresh();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
        <h3 className="font-bold text-sm">{yearMonth} 리포트 생성</h3>
        <textarea value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="잘한 점" className="w-full px-3 py-2 text-sm border rounded-xl h-16" />
        <textarea value={improvements} onChange={(e) => setImprovements(e.target.value)} placeholder="보완점" className="w-full px-3 py-2 text-sm border rounded-xl h-16" />
        <textarea value={goals} onChange={(e) => setGoals(e.target.value)} placeholder="다음 달 목표" className="w-full px-3 py-2 text-sm border rounded-xl h-16" />
        <Button variant="primary" onClick={handleGenerate} className="px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1">
          <Plus className="w-4 h-4" /> 리포트 생성
        </Button>
      </div>
      {reports.map((r) => (
        <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex justify-between items-start">
            <div>
              <p className="font-bold">{r.yearMonth}</p>
              <p className="text-xs text-slate-500">출석 {r.attendanceRate}% · 연습 {r.practiceMinutes}분</p>
            </div>
            {r.status === 'draft' ? (
              canPublish ? (
              <Button variant="ghost" onClick={() => handlePublish(r.id)} className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg flex items-center gap-1 min-h-[44px]">
                <Send className="w-3 h-3" /> 학부모 공개
              </Button>
              ) : (
              <span className="text-xs text-slate-500 font-bold">초안 · 원장이 공개합니다</span>
              )
            ) : (
              <span className="text-xs text-emerald-600 font-bold">공개됨</span>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
