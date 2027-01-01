const QUICK_STRENGTH_TAGS = [
  '리듬감 우수',
  '음악적 표현력 풍부',
  '바른 손모양 유지',
  '타건 집중력 향상',
];

const QUICK_WEAKNESS_TAGS = [
  '손목 힘 빼기',
  '손가락 번호 준수',
  '메트로놈 박자 연습',
  '왼손 반주 가볍게',
  '페달링 타이밍',
  '스타카토 탄력 타건',
];

const QUICK_HOMEWORK_TAGS = [
  '양손 따로 3번, 함께 5번',
  '어려운 마디 부분 반복',
  '메트로놈 60템포 연습',
  '악보 계이름 소리내어 읽기',
  '암보(외워서 치기) 1회',
];
import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantStaff } from '@/core/query/useTenantEntities';
import { useStaffScope } from '@/hooks/useStaffScope';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { StudentService } from '@/core/students';
import { LessonService } from '@/core/lessons';
import {
  PageHeader,
  FilterBar,
  SearchField,
  Modal,
  Button,
  Input,
  StandardDataTable,
  type StandardColumn,
  EmptyState,
} from '@/shared/components';
import { formatAgeBadge } from '@/shared/utils/localDate';
import type { LessonRecord } from '@/core/lessons/types';
import { removeById, upsertById } from '@/shared/utils/listUpdate';
import {
  Piano,
  Plus,
  Calendar,
  User,
  BookOpen,
  Sparkles,
  Edit,
  Trash2,
  X,
  Save,
  Award,
  ChevronRight,
} from 'lucide-react';
import { syncLessonHomeworkToWeeklyAssignment } from '../../services/lessonHomeworkSync';
import { todayIsoLocal } from '@/shared/utils/localDate';

export const LessonRecordsView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const orgId = useOptionalOrganization()?.currentOrganization?.id ?? null;
  const { showToast, openConfirmDialog, currentUser, setSelectedStudentId, setActiveTab } = useApp();
  const refreshKey = useStorageRefresh();
  const { staffId, scopeStudents, scopeLessons } = useStaffScope();
  const { data: teachers } = useTenantStaff(orgId);

  const [lessons, setLessons] = useState<LessonRecord[]>(() =>
    scopeLessons(LessonService.getLessonRecords())
  );
  const students = useMemo(
    () => scopeStudents(StudentService.getStudents()),
    [scopeStudents, refreshKey]
  );

  useEffect(() => {
    setLessons(scopeLessons(LessonService.getLessonRecords()));
  }, [refreshKey, scopeLessons]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentFilter, setSelectedStudentFilter] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<LessonRecord | null>(null);

  const appendTag = (field: 'weaknesses' | 'homework' | 'strengths', tag: string) => {
    setFormData((prev) => {
      const current = prev[field].trim();
      const next = current ? `${current}, ${tag}` : tag;
      return { ...prev, [field]: next };
    });
  };

  const [formData, setFormData] = useState({
    studentId: students[0]?.id || '',
    date: todayIsoLocal(),
    songTitle: '',
    progress: '',
    lessonContent: '',
    strengths: '',
    weaknesses: '',
    homework: '',
    memo: '',
  });

  const filteredLessons = useMemo(() => {
    return lessons
      .filter((l) => {
        if (selectedStudentFilter !== 'ALL' && l.studentId !== selectedStudentFilter) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchStudent = l.studentName.toLowerCase().includes(q);
          const matchSong = l.songTitle.toLowerCase().includes(q);
          const matchContent = l.lessonContent.toLowerCase().includes(q);
          if (!matchStudent && !matchSong && !matchContent) return false;
        }
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [lessons, selectedStudentFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredLessons.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pagedLessons = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredLessons.slice(start, start + pageSize);
  }, [filteredLessons, safePage, pageSize]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handleOpenCreate = () => {
    setEditingLesson(null);
    setFormData({
      studentId: students[0]?.id || '',
      date: todayIsoLocal(),
      songTitle: '',
      progress: '',
      lessonContent: '',
      strengths: '',
      weaknesses: '',
      homework: '',
      memo: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (lesson: LessonRecord) => {
    setEditingLesson(lesson);
    setFormData({
      studentId: lesson.studentId,
      date: lesson.date,
      songTitle: lesson.songTitle,
      progress: lesson.progress,
      lessonContent: lesson.lessonContent,
      strengths: lesson.strengths || '',
      weaknesses: lesson.weaknesses || '',
      homework: lesson.homework || '',
      memo: lesson.memo || ''
    });
    setIsModalOpen(true);
  };

  const handleDelete = (lesson: LessonRecord) => {
    openConfirmDialog({
      title: '수업 일지 삭제',
      message: `${lesson.studentName} 학생의 ${lesson.date} 수업 일지를 삭제하시겠습니까?`,
      isDestructive: true,
      confirmText: '삭제하기',
      onConfirm: () => {
        LessonService.deleteLessonRecord(lesson.id);
        setLessons((prev) => removeById(prev, lesson.id));
        showToast('수업 일지가 삭제되었습니다.', 'info');
      }
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === formData.studentId);
    if (!st) {
      showToast('학생을 선택해주세요.', 'warning');
      return;
    }
    if (!formData.songTitle.trim()) {
      showToast('수업 곡/진도를 입력해주세요.', 'warning');
      return;
    }

    const saved = LessonService.saveLessonRecord({
      ...(editingLesson ? { id: editingLesson.id } : {}),
      studentId: st.id,
      studentName: st.name,
      teacherId: staffId || teachers[0]?.id || '',
      teacherName: currentUser.name,
      date: formData.date,
      songTitle: formData.songTitle.trim(),
      progress: formData.progress.trim(),
      lessonContent: formData.lessonContent.trim(),
      strengths: formData.strengths.trim(),
      weaknesses: formData.weaknesses.trim(),
      homework: formData.homework.trim(),
      memo: formData.memo.trim(),
    });
    setLessons((prev) => upsertById(prev, saved));

    syncLessonHomeworkToWeeklyAssignment({
      studentId: st.id,
      songTitle: formData.songTitle,
      homework: formData.homework,
      staffId,
    });

    showToast(
      editingLesson
        ? '수업 일지가 수정되었습니다.'
        : formData.homework.trim()
          ? '수업 일지와 주간 과제가 등록되었습니다.'
          : '새 수업 일지가 등록되었습니다.',
      'success'
    );
    setIsModalOpen(false);
  };

  const createButton = (
    <Button
      type="button"
      variant="primary"
      size="md"
      onClick={handleOpenCreate}
      className="rounded-xl font-bold gap-2"
    >
      <Plus className="w-4 h-4" />
      수업 일지 작성
    </Button>
  );

  const columns: StandardColumn<LessonRecord>[] = [
    {
      key: 'date',
      header: '일자',
      width: '105px',
      className: 'font-mono text-xs font-semibold text-slate-600 whitespace-nowrap',
      render: (l) => l.date,
    },
    {
      key: 'student',
      header: '학생 · 강사',
      width: '130px',
      render: (l) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedStudentId(l.studentId);
              setActiveTab('students');
            }}
            className="font-bold text-slate-900 hover:text-blue-600 hover:underline text-left truncate block cursor-pointer"
          >
            {l.studentName}
          </button>
          <span className="text-[11px] text-slate-400">{l.teacherName}</span>
        </div>
      ),
    },
    {
      key: 'song',
      header: '곡명 · 진도',
      width: '210px',
      render: (l) => (
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 truncate">{l.songTitle}</p>
          {l.progress && (
            <p className="text-[11px] text-slate-500 truncate mt-0.5">{l.progress}</p>
          )}
        </div>
      ),
    },
    {
      key: 'content',
      header: '수업 내용 · 과제',
      render: (l) => (
        <div className="min-w-0 space-y-0.5 text-xs">
          {l.lessonContent && (
            <p className="text-slate-700 line-clamp-1">{l.lessonContent}</p>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
            {l.strengths && <span className="text-emerald-700">잘한 점: {l.strengths}</span>}
            {l.weaknesses && <span className="text-amber-700">보완: {l.weaknesses}</span>}
            {l.homework && <span className="text-blue-700 font-medium">과제: {l.homework}</span>}
          </div>
        </div>
      ),
    },
    {
      key: 'actions',
      header: '관리',
      align: 'right',
      width: '88px',
      render: (l) => (
        <div
          className="flex items-center justify-end gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-md"
            onClick={() => handleOpenEdit(l)}
            className="text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg"
            aria-label="수정"
          >
            <Edit className="w-3.5 h-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-md"
            onClick={() => handleDelete(l)}
            className="text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
            aria-label="삭제"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className={embedded ? 'max-w-6xl mx-auto w-full space-y-4 pb-2' : 'max-w-6xl mx-auto w-full space-y-4 pb-4'}>
      {!embedded ? (
        <PageHeader
          icon={<Piano className="w-6 h-6" />}
          title="수업 일지 및 진도 관리"
          description="원생별 레슨 일지 작성, 연습 과제 부여 및 주간 진도 체크"
          actions={createButton}
        />
      ) : (
        <div className="flex justify-end">{createButton}</div>
      )}

      <FilterBar>
        <select
          value={selectedStudentFilter}
          onChange={(e) => {
            setSelectedStudentFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="px-3.5 py-2 min-h-[44px] text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
        >
          <option value="ALL">전체 학생</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.level})
            </option>
          ))}
        </select>
        <SearchField
          value={searchQuery}
          debounceMs={200}
          onChange={(q) => {
            setSearchQuery(q);
            setCurrentPage(1);
          }}
          placeholder="학생, 수업 곡명, 내용 검색..."
          className="flex-1 min-w-[200px]"
        />
        <span className="text-xs text-slate-500 font-medium shrink-0">
          총 <strong className="text-slate-800">{filteredLessons.length}건</strong>
        </span>
      </FilterBar>

      {/* Lesson Records Compact Table + Pagination */}
      <StandardDataTable
        data={pagedLessons}
        columns={columns}
        density="compact"
        keyExtractor={(l) => l.id}
        onRowClick={(l) => handleOpenEdit(l)}
        pagination={{
          currentPage: safePage,
          totalItems: filteredLessons.length,
          pageSize,
          pageSizeOptions: [15, 30, 50],
          onPageChange: setCurrentPage,
          onPageSizeChange: (nextSize) => {
            setPageSize(nextSize);
            setCurrentPage(1);
          },
        }}
        emptyState={
          <EmptyState
            icon={<Piano className="w-8 h-8 text-slate-300" />}
            title="등록된 수업 일지가 없습니다"
            description="상단의 '수업 일지 작성' 버튼으로 학생별 레슨 기록을 남겨보세요."
            action={{
              label: '수업 일지 작성',
              onClick: handleOpenCreate,
            }}
            className="border-dashed"
          />
        }
        renderMobileCard={(l) => (
          <div
            onClick={() => handleOpenEdit(l)}
            className="bg-white rounded-xl border border-slate-200/90 p-3 space-y-1.5 shadow-2xs"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono text-[11px] font-semibold text-slate-500">{l.date}</span>
                <span className="font-bold text-sm text-slate-900 truncate">{l.studentName}</span>
                <span className="text-[11px] text-slate-400">· {l.teacherName}</span>
              </div>
              <div
                className="flex items-center gap-0.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-md"
                  onClick={() => handleOpenEdit(l)}
                  aria-label="수정"
                >
                  <Edit className="w-3.5 h-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-md"
                  onClick={() => handleDelete(l)}
                  className="text-rose-500 hover:bg-rose-50"
                  aria-label="삭제"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <p className="text-xs font-semibold text-slate-800 truncate">
              {l.songTitle} {l.progress ? `· ${l.progress}` : ''}
            </p>
            {l.homework && (
              <p className="text-[11px] text-blue-700 truncate">과제: {l.homework}</p>
            )}
          </div>
        )}
      />

      {/* Lesson Form Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingLesson ? '수업 일지 수정' : '새 수업 일지 작성'}
        maxWidth="lg"
        intent="form"
        dirty={Boolean(formData.songTitle.trim() || formData.lessonContent.trim() || formData.homework.trim())}
      >
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">학생 선택</label>
                  <select
                    value={formData.studentId}
                    onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-bold"
                  >
                    {students.map((s) => {
                      const sub = [s.school, formatAgeBadge(s.birthDate)].filter(Boolean).join(' · ');
                      return (
                        <option key={s.id} value={s.id}>
                          {sub ? `${s.name} (${sub})` : s.name}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">수업 일자</label>
                  <Input
                    type="date"
                    required
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">수업 곡 / 교재</label>
                  <Input
                    type="text"
                    required
                    placeholder="예: 체르니 100번 25번"
                    value={formData.songTitle}
                    onChange={(e) => setFormData({ ...formData, songTitle: e.target.value })}
                    className="text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">진도 상태</label>
                  <Input
                    type="text"
                    placeholder="예: 양손 완성, 페달 연습 중"
                    value={formData.progress}
                    onChange={(e) => setFormData({ ...formData, progress: e.target.value })}
                    className="text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">수업 지도 내용</label>
                <textarea
                  rows={3}
                  required
                  placeholder="오늘 지도한 테크닉, 리듬, 터치, 음악적 표현 등..."
                  value={formData.lessonContent}
                  onChange={(e) => setFormData({ ...formData, lessonContent: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">잘한 점 (칭찬)</label>
                  <Input
                    type="text"
                    placeholder="예: 강약 조절이 매우 돋보임"
                    value={formData.strengths}
                    onChange={(e) => setFormData({ ...formData, strengths: e.target.value })}
                    className="text-xs"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {QUICK_STRENGTH_TAGS.map((tag) => (
                      <Button
                        key={tag}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => appendTag("strengths", tag)}
                        className="min-h-0 h-auto text-[11px] px-2.5 py-1 rounded-full font-medium"
                      >
                        +{tag}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">보완할 점</label>
                  <Input
                    type="text"
                    placeholder="예: 손목에 힘 빼고 가볍게 타건"
                    value={formData.weaknesses}
                    onChange={(e) => setFormData({ ...formData, weaknesses: e.target.value })}
                    className="text-xs"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {QUICK_WEAKNESS_TAGS.map((tag) => (
                      <Button
                        key={tag}
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => appendTag("weaknesses", tag)}
                        className="min-h-0 h-auto text-[10px] px-2.5 py-1 rounded-full bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100 font-medium"
                      >
                        +{tag}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">홈워크 / 과제</label>
                <Input
                  type="text"
                  placeholder="예: 매일 오른손 따로 3번, 양손 5번 연습"
                  value={formData.homework}
                  onChange={(e) => setFormData({ ...formData, homework: e.target.value })}
                  className="text-xs"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {QUICK_HOMEWORK_TAGS.map((tag) => (
                    <Button
                      key={tag}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => appendTag("homework", tag)}
                      className="min-h-0 h-auto text-[11px] px-2.5 py-1 rounded-full font-medium"
                    >
                      +{tag}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => setIsModalOpen(false)}
                >
                  취소
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  leftIcon={<Save className="w-4 h-4" />}
                >
                  일지 저장
                </Button>
              </div>
            </form>
      </Modal>
    </div>
  );
};

const MusicIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
  </svg>
);
