import { Button } from '@/shared/components/ui/Button';
import { Input } from '@/shared/components/ui/Input';
import { Select, Textarea } from '@/shared/components/ui';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import React, { useMemo, useState } from 'react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { useStudentNavigation } from '@/hooks/useStudentNavigation';
import { useStaffScope } from '@/hooks/useStaffScope';
import { useStaffGrants } from '@/hooks/useStaffGrants';
import { studentMatchesGuardianQuery } from '@/core/parent/guardianHelpers';
import type { AcademyEvent, EventParticipantSummary } from '@/core/events';
import type { PerformanceVideo } from '@/core/lessons/types';
import type { ConfirmDialogOptions } from '@/shared/feedback/confirmTypes';
import {
  EmptyState,
  FilterTabs,
  Modal,
  PageHeader,
  SearchField,
  StatusBadge,
  SummaryMetricCard,
  type FilterTabItem,
} from '@/shared/components';
import { formatCurrency, formatPhone } from '@/utils/formatters';
import { getYouTubeWatchUrl } from '@/utils/youtube';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { useClipboard } from '@/shared/hooks/useClipboard';
import {
  Award,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Music2,
  Pencil,
  Phone,
  Plus,
  Printer,
  Trash2,
  UserPlus,
  Users,
  Video,
  Sparkles,
} from 'lucide-react';
import { EventQuickBoard } from './EventQuickBoard';
import {
  calculateEventDDay,
  mergeScopedParticipantIds,
  type RecitalQuickEntry,
} from './eventQuickBoardHelpers';
import {
  renderContestSvgAward,
  type ContestEntry,
  type EventContest,
} from '../domain/eventContestEngine';
import {
  buildAchievementExportItems,
  buildAwardCongratsNoticeText,
  buildPendingFollowUpNoticeText,
  buildRecruitmentNoticeText,
  buildRehearsalOrderNoticeText,
  downloadContestSvgAward,
  printContestSvgAwards,
  type EventAchievementExportItem,
  type EventAchievementExportResult,
  type EventNoticeTemplateId,
  type EventRepertoireOption,
} from '../domain/eventNoticeAndAwardHelpers';

type EventFilter = 'upcoming' | 'past' | 'all';

export interface EventCustomerSummary {
  id: string;
  name: string;
  phone?: string;
  grade?: string;
  level?: string;
  teacherId?: string;
  status?: string;
}

export interface EventManagementDeps {
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  openConfirmDialog: (options: ConfirmDialogOptions) => void;
  eventTypeLabels: Record<string, string>;
  getActiveCustomers: () => EventCustomerSummary[];
  getEvents: () => AcademyEvent[];
  getEventById: (eventId: string) => AcademyEvent | undefined;
  getParticipantSummaries: (eventId: string) => EventParticipantSummary[];
  getVideosByEventId: (eventId: string) => PerformanceVideo[];
  saveEvent: (event: Omit<AcademyEvent, 'id'> & { id?: string }) => AcademyEvent;
  deleteEvent: (eventId: string) => boolean;
  addParticipant: (eventId: string, customerId: string) => AcademyEvent | null;
  removeParticipant: (eventId: string, customerId: string) => AcademyEvent | null;
  /** Optional Phase 3: industry-agnostic repertoire autocomplete options */
  getRepertoireOptions?: () => EventRepertoireOption[];
  /** Optional Phase 3: already-exported achievement keys (`${eventId}:${entryId}`) */
  getExportedAchievementKeys?: (eventId: string) => ReadonlySet<string>;
  /** Optional Phase 3: idempotent achievement export callback */
  exportAchievements?: (items: EventAchievementExportItem[]) => EventAchievementExportResult;
  /** Optional Phase 2 (2-2): IncomeEntry ledger-verified paid student IDs for an event */
  getLedgerPaidStudentIds?: (eventId: string) => ReadonlySet<string>;
}

export interface EventManagementViewProps {
  deps: EventManagementDeps;
  title?: string;
  description?: string;
}

export const EventManagementView: React.FC<EventManagementViewProps> = ({
  deps,
  title = '행사·발표회 관리',
  description = '행사 참가 고객 배정, 세부 프로그램 및 이력 관리',
}) => {
  const {
    showToast,
    openConfirmDialog,
    eventTypeLabels,
    getActiveCustomers,
    getEvents,
    getEventById,
    getParticipantSummaries,
    getVideosByEventId,
    saveEvent,
    deleteEvent,
    addParticipant,
    removeParticipant,
    getRepertoireOptions,
    getExportedAchievementKeys,
    exportAchievements,
    getLedgerPaidStudentIds,
  } = deps;
  const { currentOrganization } = useOrganization();
  const organizationId = currentOrganization?.id ?? null;
  const venueName = currentOrganization?.name || '모아 음악학원';
  const { openStudent } = useStudentNavigation();
  const refreshKey = useStorageRefresh();
  const { allow } = useStaffGrants();
  const canManageRecitals = allow('recitals');
  const { scopeRecitalEvents, scopeStudents, getMyStudentIds, isScoped } = useStaffScope();
  const { copy: copyText } = useClipboard();

  const [filter, setFilter] = useState<EventFilter>('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [participantSearch, setParticipantSearch] = useState('');
  const [detailTab, setDetailTab] = useState<'quickBoard' | 'participants'>('quickBoard');
  const [previewAward, setPreviewAward] = useState<{
    contest: EventContest;
    entry: ContestEntry;
  } | null>(null);
  const [noticeModal, setNoticeModal] = useState<{
    contest: EventContest;
    entries: ContestEntry[];
    template: Exclude<EventNoticeTemplateId, 'pending'>;
    text: string;
  } | null>(null);

  const [formTitle, setFormTitle] = useState('');
  const [formDate, setFormDate] = useState(todayIsoLocal);
  const [formType, setFormType] = useState<'concert' | 'competition'>('concert');
  const [formFee, setFormFee] = useState<number>(0);
  const [formDescription, setFormDescription] = useState('');

  const today = todayIsoLocal();
  const allStudents = getActiveCustomers();
  const students = useMemo(
    () => scopeStudents(allStudents as Parameters<typeof scopeStudents>[0]) as EventCustomerSummary[],
    [allStudents, scopeStudents]
  );
  const events = useMemo(
    () => scopeRecitalEvents(getEvents(), allStudents as Parameters<typeof scopeRecitalEvents>[1]),
    [allStudents, getEvents, scopeRecitalEvents, refreshKey]
  );

  const eventCounts = useMemo(() => {
    const upcoming = events.filter((ev) => ev.startDate >= today).length;
    const past = events.length - upcoming;
    return { upcoming, past, all: events.length };
  }, [events, today]);

  const filterTabItems = useMemo<FilterTabItem<EventFilter>[]>(
    () => [
      { id: 'upcoming', label: `예정 (${eventCounts.upcoming})` },
      { id: 'past', label: `지난 행사 (${eventCounts.past})` },
      { id: 'all', label: `전체 (${eventCounts.all})` },
    ],
    [eventCounts]
  );

  const autoSwitchedPastRef = React.useRef(false);
  React.useEffect(() => {
    if (autoSwitchedPastRef.current) return;
    if (filter === 'upcoming' && eventCounts.upcoming === 0 && eventCounts.past > 0) {
      autoSwitchedPastRef.current = true;
      setFilter('past');
    }
  }, [filter, eventCounts.upcoming, eventCounts.past]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (filter === 'upcoming' && ev.startDate < today) return false;
      if (filter === 'past' && ev.startDate >= today) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return ev.title.toLowerCase().includes(q) || (ev.description || '').toLowerCase().includes(q);
      }
      return true;
    });
  }, [events, filter, searchQuery, today, refreshKey]);

  const selectedEvent = selectedEventId ? getEventById(selectedEventId) : null;
  const participants = useMemo(() => {
    const raw = selectedEvent ? getParticipantSummaries(selectedEvent.id) : [];
    if (!isScoped) return raw;
    const ids = getMyStudentIds(allStudents as Parameters<typeof getMyStudentIds>[0]);
    return raw.filter((p) => ids.has(p.studentId));
  }, [selectedEvent, isScoped, getMyStudentIds, allStudents, refreshKey]);
  const eventVideos = selectedEvent ? getVideosByEventId(selectedEvent.id) : [];
  const videoStudentIds = useMemo(
    () => new Set(eventVideos.map((v) => v.studentId).filter(Boolean)),
    [eventVideos]
  );
  const repertoireOptions = useMemo(
    () => (getRepertoireOptions ? getRepertoireOptions() : []),
    [getRepertoireOptions, refreshKey]
  );
  const exportedEntryKeys = useMemo(
    () =>
      selectedEvent && getExportedAchievementKeys
        ? getExportedAchievementKeys(selectedEvent.id)
        : undefined,
    [selectedEvent, getExportedAchievementKeys, refreshKey]
  );
  const ledgerPaidStudentIds = useMemo(
    () =>
      selectedEvent && getLedgerPaidStudentIds
        ? getLedgerPaidStudentIds(selectedEvent.id)
        : undefined,
    [selectedEvent, getLedgerPaidStudentIds, refreshKey]
  );

  const stats = useMemo(() => {
    const upcoming = events.filter((e) => e.startDate >= today).length;
    const totalParticipants = events.reduce((sum, e) => sum + (e.participantIds?.length || 0), 0);
    const withVideos = events.reduce(
      (sum, e) => sum + getVideosByEventId(e.id).length,
      0
    );
    return { upcoming, totalParticipants, withVideos };
  }, [events, today, refreshKey]);

  const availableStudents = useMemo(() => {
    const selectedIds = new Set(selectedEvent?.participantIds || []);
    return students.filter((s) => {
      if (selectedIds.has(s.id)) return false;
      if (!participantSearch.trim()) return true;
      const q = participantSearch.toLowerCase();
      return s.name.toLowerCase().includes(q) || studentMatchesGuardianQuery(s.id, participantSearch);
    });
  }, [students, selectedEvent, participantSearch]);

  const openCreateModal = () => {
    setEditingEventId(null);
    setFormTitle('');
    setFormDate(todayIsoLocal());
    setFormType('concert');
    setFormFee(0);
    setFormDescription('');
    setIsFormOpen(true);
  };

  const openEditModal = (ev: AcademyEvent) => {
    setEditingEventId(ev.id);
    setFormTitle(ev.title);
    setFormDate(ev.startDate);
    setFormType(ev.type === 'competition' ? 'competition' : 'concert');
    setFormFee(Number(ev.participationFee ?? 0));
    setFormDescription(ev.description || '');
    setIsFormOpen(true);
  };

  const handleSubmitEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    const existing = editingEventId ? getEventById(editingEventId) : undefined;
    const fee = Math.max(0, Math.round(Number(formFee) || 0));

    const saved = saveEvent({
      ...(existing ?? {}),
      id: existing?.id,
      title: formTitle.trim(),
      startDate: formDate,
      type: formType,
      description: formDescription.trim() || undefined,
      color: formType === 'concert' ? '#4f46e5' : '#d97706',
      participantIds: existing?.participantIds ?? [],
      participationFee: fee > 0 ? fee : undefined,
    });

    showToast(
      existing
        ? `'${saved.title}' 일정이 수정되었습니다.`
        : `'${saved.title}' 일정이 등록되었습니다.`,
      'success'
    );
    setSelectedEventId(saved.id);
    setIsFormOpen(false);
    setEditingEventId(null);
  };

  const handleDeleteEvent = (event: AcademyEvent) => {
    openConfirmDialog({
      title: '일정 삭제',
      message: `'${event.title}' 일정을 삭제하시겠습니까?\n참가자·영상 연결 정보는 유지되지만 일정에서 제거됩니다.`,
      isDestructive: true,
      confirmText: '삭제하기',
      onConfirm: () => {
        deleteEvent(event.id);
        if (selectedEventId === event.id) setSelectedEventId(null);
        showToast('일정이 삭제되었습니다.', 'info');
      },
    });
  };

  const handleSyncBoardParticipants = (participatingIds: string[]) => {
    if (!selectedEvent) return;
    const mergedIds = mergeScopedParticipantIds({
      existingParticipantIds: selectedEvent.participantIds || [],
      scopedCustomerIds: students.map((s) => s.id),
      nextScopedParticipatingIds: participatingIds,
      isScoped,
    });
    saveEvent({
      ...selectedEvent,
      participantIds: mergedIds,
    });
    showToast(
      isScoped
        ? `담당 참가자 내역이 병합 동기화되었습니다 (전체 ${mergedIds.length}명).`
        : `참가 확정자 ${mergedIds.length}명이 행사에 동기화되었습니다.`,
      'success'
    );
  };

  const handleCopyCueSheet = (text: string) => {
    void copyText(text).then((ok) => {
      if (ok) {
        showToast('무대 큐시트가 클립보드에 복사되었습니다.', 'success');
      } else {
        showToast('큐시트 복사에 실패했습니다. 브라우저 권한을 확인해 주세요.', 'error');
      }
    });
  };

  const buildNoticeTextForTemplate = (
    event: AcademyEvent,
    contest: EventContest,
    contestEntries: readonly ContestEntry[],
    template: Exclude<EventNoticeTemplateId, 'pending'>
  ): string => {
    if (template === 'rehearsal') {
      return buildRehearsalOrderNoticeText({ contest, entries: contestEntries });
    }
    if (template === 'congrats') {
      return buildAwardCongratsNoticeText({ event, venueName, entries: contestEntries });
    }
    return buildRecruitmentNoticeText({ event, venueName });
  };

  const handleOpenNoticeModal = (contest: EventContest, contestEntries: ContestEntry[]) => {
    if (!selectedEvent) return;
    const defaultTemplate: Exclude<EventNoticeTemplateId, 'pending'> =
      selectedEvent.startDate < today ? 'congrats' : 'recruitment';
    setNoticeModal({
      contest,
      entries: contestEntries,
      template: defaultTemplate,
      text: buildNoticeTextForTemplate(selectedEvent, contest, contestEntries, defaultTemplate),
    });
  };

  const handleSwitchNoticeTemplate = (template: Exclude<EventNoticeTemplateId, 'pending'>) => {
    if (!selectedEvent || !noticeModal) return;
    setNoticeModal({
      ...noticeModal,
      template,
      text: buildNoticeTextForTemplate(
        selectedEvent,
        noticeModal.contest,
        noticeModal.entries,
        template
      ),
    });
  };

  const handleCopyPendingNotice = (entry: RecitalQuickEntry) => {
    if (!selectedEvent) return;
    const text = buildPendingFollowUpNoticeText({
      event: selectedEvent,
      venueName,
      participantName: entry.studentName,
      pieceTitle: entry.pieceTitle,
    });
    void copyText(text).then((ok) => {
      if (ok) {
        showToast(`${entry.studentName} 참가 확인 안내문이 복사되었습니다.`, 'success');
      } else {
        showToast('안내문 복사에 실패했습니다. 권한을 확인해 주세요.', 'error');
      }
    });
  };

  const handleBatchPrintAwards = (contest: EventContest, contestEntries: ContestEntry[]) => {
    if (contestEntries.length === 0) {
      showToast('인쇄할 참가 확정자가 없습니다.', 'warning');
      return;
    }
    const ok = printContestSvgAwards(contest, contestEntries);
    if (!ok) {
      showToast('팝업이 차단되어 인쇄 창을 열 수 없습니다. 브라우저 팝업 허용을 확인해 주세요.', 'warning');
    }
  };

  const handleExportAchievements = (boardEntries: RecitalQuickEntry[]) => {
    if (!selectedEvent || !exportAchievements) return;
    const items = buildAchievementExportItems(selectedEvent, boardEntries);
    if (items.length === 0) {
      showToast('성취도 이력으로 내보낼 참가 확정자가 없습니다.', 'warning');
      return;
    }
    openConfirmDialog({
      title: '성취도 이력 내보내기',
      message: `참가 확정 ${items.length}명의 '${selectedEvent.title}' 기록을 성취도 이력으로 내보내시겠습니까?\n이미 내보낸 항목은 중복 생성되지 않습니다.`,
      confirmText: '내보내기',
      onConfirm: () => {
        const result = exportAchievements(items);
        showToast(
          `성취도 내보내기 완료: 신규 ${result.createdCount}건 반영 · 중복 ${result.skippedCount}건 건너뜀`,
          result.createdCount > 0 ? 'success' : 'info'
        );
      },
    });
  };

  const handleAddParticipant = (studentId: string) => {
    if (!selectedEvent) return;
    addParticipant(selectedEvent.id, studentId);
    showToast('참가 학생이 추가되었습니다.', 'success');
    setParticipantSearch('');
  };

  const handleRemoveParticipant = (studentId: string, studentName: string) => {
    if (!selectedEvent) return;
    openConfirmDialog({
      title: '참가자 제외',
      message: `${studentName} 학생을 참가 명단에서 제외하시겠습니까?`,
      isDestructive: true,
      confirmText: '제외하기',
      onConfirm: () => {
        removeParticipant(selectedEvent.id, studentId);
        showToast('참가 명단에서 제외되었습니다.', 'info');
      },
    });
  };

  const videoCompletionRate =
    participants.length > 0
      ? Math.round((participants.filter((p) => p.hasVideo).length / participants.length) * 100)
      : 0;

  return (
    <div className="max-w-6xl mx-auto w-full space-y-4 pb-4">
      <PageHeader
        icon={<Award className="w-6 h-6" />}
        iconClassName="text-slate-800"
        title={title}
        description={description}
        actions={
          canManageRecitals ? (
            <Button
              variant="ghost"
              onClick={openCreateModal}
              className="px-4 py-2.5 min-h-[44px] bg-blue-500 hover:bg-blue-600 text-white text-xs sm:text-sm font-bold rounded-xl flex items-center gap-2 w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              행사 등록
            </Button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryMetricCard label="예정 행사" value={`${stats.upcoming}건`} variant="purple" />
        <SummaryMetricCard label="총 참가 등록" value={`${stats.totalParticipants}명`} />
        <SummaryMetricCard label="행사 연결 영상" value={`${stats.withVideos}개`} variant="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-3">
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
            <FilterTabs tabs={filterTabItems} active={filter} onChange={setFilter} />
            <SearchField
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="행사명 검색..."
            />
          </div>

          {filteredEvents.length === 0 ? (
            <EmptyState
              icon={<Music2 className="w-10 h-10" />}
              title="등록된 행사가 없습니다"
              className="rounded-2xl p-8"
            />
          ) : (
            filteredEvents.map((ev) => {
              const count = ev.participantIds?.length || 0;
              const videos = getVideosByEventId(ev.id);
              const isSelected = selectedEventId === ev.id;
              const diffDays = calculateEventDDay(ev.startDate, today);
              return (
                <Button
                  variant="ghost"
                  key={ev.id}
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`w-full text-left bg-white rounded-2xl border p-4 transition-all ${
                    isSelected
                      ? 'border-slate-300 ring-2 ring-slate-200 shadow-sm'
                      : 'border-slate-200/80 hover:border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            ev.type === 'concert'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {eventTypeLabels[ev.type]}
                        </span>
                        {ev.startDate >= today && (
                          <StatusBadge status="success" size="sm">
                            {diffDays === 0 ? 'D-day' : `D-${diffDays}`}
                          </StatusBadge>
                        )}
                      </div>
                      <p className="font-bold text-slate-900 mt-1 text-sm">{ev.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 tabular-nums">
                        <Calendar className="w-3.5 h-3.5" />
                        {ev.startDate}
                        {ev.participationFee && ev.participationFee > 0
                          ? ` · ${formatCurrency(ev.participationFee)}`
                          : ''}
                      </p>
                    </div>
                    <ChevronRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-slate-800' : 'text-slate-300'}`} />
                  </div>
                  <div className="flex items-center gap-3 mt-3 text-[11px] text-slate-500 tabular-nums">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {count}명
                    </span>
                    <span className="flex items-center gap-1">
                      <Video className="w-3.5 h-3.5" /> {videos.length}개 영상
                    </span>
                  </div>
                </Button>
              );
            })
          )}
        </div>

        <div
          className={`lg:col-span-3 ${
            selectedEvent
              ? 'fixed top-0 left-0 right-0 bottom-0 z-50 lg:static lg:z-auto flex flex-col bg-white lg:bg-transparent overflow-hidden lg:overflow-visible'
              : 'hidden lg:block'
          }`}
        >
          {!selectedEvent ? (
            <EmptyState
              icon={<Award className="w-12 h-12" />}
              title="왼쪽에서 행사를 선택하세요"
              className="h-full flex flex-col items-center justify-center min-h-[320px]"
            />
          ) : (
            <>
              <div className="lg:hidden flex items-center gap-2 px-4 py-3 border-b border-slate-200 bg-white shrink-0">
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => setSelectedEventId(null)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-600"
                  aria-label="목록으로"
                >
                  <ChevronLeft className="w-5 h-5" />
                </Button>
                <span className="font-bold text-sm text-slate-900 truncate flex-1">{selectedEvent.title}</span>
              </div>

              <div className="flex-1 overflow-y-auto lg:overflow-visible">
                <div className="bg-white rounded-xl lg:border border-slate-200/80 lg:shadow-xs overflow-hidden">
                  <div className="p-5 border-b border-slate-100 bg-slate-50/70">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            selectedEvent.type === 'concert'
                              ? 'bg-slate-100 text-slate-700'
                              : 'bg-amber-100 text-amber-700'
                          }`}
                        >
                          {eventTypeLabels[selectedEvent.type]}
                        </span>
                        <h3 className="text-lg font-black text-slate-900 mt-2">{selectedEvent.title}</h3>
                        <p className="text-xs text-slate-500 mt-1 tabular-nums">
                          {selectedEvent.startDate}
                          {selectedEvent.participationFee && selectedEvent.participationFee > 0
                            ? ` · 참가비 ${formatCurrency(selectedEvent.participationFee)}`
                            : ' · 참가비 미설정 (무료)'}
                        </p>
                        {selectedEvent.description && (
                          <p className="text-xs text-slate-600 mt-2">{selectedEvent.description}</p>
                        )}
                      </div>
                      {canManageRecitals && (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            onClick={() => openEditModal(selectedEvent)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-xl"
                            title="행사 수정"
                            aria-label="행사 수정"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            onClick={() => handleDeleteEvent(selectedEvent)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl"
                            title="일정 삭제"
                            aria-label="일정 삭제"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 p-3 bg-white rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between text-xs mb-2">
                        <span className="font-bold text-slate-700">영상 등록률</span>
                        <span className="font-black text-slate-700 tabular-nums">{videoCompletionRate}%</span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full transition-all"
                          style={{ width: `${videoCompletionRate}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                        {participants.filter((p) => p.hasVideo).length}/{participants.length}명 영상 등록
                      </p>
                    </div>
                  </div>

                  <div className="flex border-b border-slate-200 bg-slate-50/60 px-5 pt-3 gap-2">
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => setDetailTab('quickBoard')}
                      className={`pb-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all ${
                        detailTab === 'quickBoard'
                          ? 'border-blue-600 text-blue-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-slate-800" />
                      1터치 취합 현황판
                    </Button>
                    <Button
                      variant="ghost"
                      type="button"
                      onClick={() => setDetailTab('participants')}
                      className={`pb-2.5 px-3 text-xs font-bold border-b-2 flex items-center gap-1.5 transition-all ${
                        detailTab === 'participants'
                          ? 'border-blue-600 text-blue-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5 text-slate-800" />
                      참가 명단 & 연주 영상 ({participants.length}명)
                    </Button>
                  </div>

                  {detailTab === 'quickBoard' ? (
                    <div className="p-4 sm:p-5">
                      <EventQuickBoard
                        event={selectedEvent}
                        organizationId={organizationId}
                        venueName={venueName}
                        students={students}
                        scopedCustomerIds={isScoped ? students.map((s) => s.id) : undefined}
                        isScoped={isScoped}
                        ledgerPaidStudentIds={ledgerPaidStudentIds}
                        repertoireOptions={repertoireOptions}
                        videoStudentIds={videoStudentIds}
                        exportedEntryKeys={exportedEntryKeys}
                        onNotify={showToast}
                        onSyncParticipants={handleSyncBoardParticipants}
                        onCopyCueSheet={handleCopyCueSheet}
                        onCopyPendingNotice={handleCopyPendingNotice}
                        onOpenNoticeModal={handleOpenNoticeModal}
                        onPreviewAward={(contest, entry) => setPreviewAward({ contest, entry })}
                        onBatchPrintAwards={handleBatchPrintAwards}
                        onExportAchievements={exportAchievements ? handleExportAchievements : undefined}
                      />
                    </div>
                  ) : (
                    <div className="p-5 space-y-5">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                          <Users className="w-4 h-4 text-slate-800" />
                          참가 학생 ({participants.length}명)
                        </h4>

                        {participants.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 text-center bg-slate-50 rounded-xl">
                            아직 참가 학생이 없습니다. 아래에서 추가하세요.
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {participants.map((p) => (
                              <div
                                key={p.studentId}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl border border-slate-100 bg-slate-50/50"
                              >
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-sm text-slate-900">{p.studentName}</span>
                                    {p.level && (
                                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                                        {p.level}
                                      </span>
                                    )}
                                    {p.hasVideo ? (
                                      <StatusBadge status="success" size="sm">
                                        <CheckCircle2 className="w-3 h-3" /> 영상 등록
                                      </StatusBadge>
                                    ) : (
                                      <StatusBadge status="danger" size="sm">영상 미등록</StatusBadge>
                                    )}
                                  </div>
                                  {p.parentPhone && (
                                    <a
                                      href={`tel:${p.parentPhone}`}
                                      className="text-[11px] text-slate-800 font-semibold mt-0.5 inline-flex items-center gap-1"
                                    >
                                      <Phone className="w-3 h-3" /> {formatPhone(p.parentPhone)}
                                    </a>
                                  )}
                                </div>
                                <div className="flex items-center gap-2">
                                  {p.hasVideo && p.videoId && (
                                    <a
                                      href={
                                        getYouTubeWatchUrl(
                                          eventVideos.find((v) => v.id === p.videoId)?.youtubeUrl || ''
                                        ) || '#'
                                      }
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="px-2.5 py-1.5 text-[11px] font-bold bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-slate-800 flex items-center gap-1"
                                    >
                                      <ExternalLink className="w-3 h-3" /> 영상
                                    </a>
                                  )}
                                  <Button
                                    variant="ghost"
                                    onClick={() => openStudent(p.studentId, 'videos')}
                                    className="px-2.5 py-1.5 text-[11px] font-bold bg-blue-500 text-white rounded-lg hover:bg-slate-800"
                                  >
                                    {p.hasVideo ? '학생 보기' : '영상 등록'}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    onClick={() => handleRemoveParticipant(p.studentId, p.studentName)}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-lg"
                                    aria-label={`${p.studentName} 참가자 제외`}
                                    title="참가자 제외"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="pt-4 border-t border-slate-100">
                        <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                          <UserPlus className="w-4 h-4 text-emerald-600" />
                          참가 학생 추가
                        </h4>
                        <SearchField
                          value={participantSearch}
                          onChange={setParticipantSearch}
                          placeholder="학생명 검색..."
                          className="mb-2"
                        />
                        <div className="max-h-40 overflow-y-auto space-y-1">
                          {availableStudents.length === 0 ? (
                            <p className="text-xs text-slate-400 py-3 text-center">추가 가능한 학생이 없습니다</p>
                          ) : (
                            availableStudents.slice(0, 8).map((st) => (
                              <Button
                                variant="ghost"
                                key={st.id}
                                onClick={() => handleAddParticipant(st.id)}
                                className="w-full flex items-center justify-between px-3 py-2 text-xs rounded-xl hover:bg-slate-50 border border-transparent hover:border-slate-200"
                              >
                                <span className="font-semibold text-slate-800">{st.name}</span>
                                <Plus className="w-3.5 h-3.5 text-slate-800" />
                              </Button>
                            ))
                          )}
                        </div>
                      </div>

                      {eventVideos.length > 0 && (
                        <div className="pt-4 border-t border-slate-100">
                          <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-3">
                            <Video className="w-4 h-4 text-slate-800" />
                            등록된 연주 영상 ({eventVideos.length})
                          </h4>
                          <div className="space-y-2">
                            {eventVideos.map((video) => (
                              <div
                                key={video.id}
                                className="flex items-center justify-between p-3 rounded-xl bg-slate-50/50 border border-slate-200 text-xs"
                              >
                                <div>
                                  <p className="font-bold text-slate-900">{video.studentName}</p>
                                  <p className="text-slate-600 mt-0.5">{video.title}</p>
                                  {video.songTitle && (
                                    <p className="text-slate-700 font-semibold mt-0.5">🎵 {video.songTitle}</p>
                                  )}
                                </div>
                                <a
                                  href={getYouTubeWatchUrl(video.youtubeUrl) || '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 text-slate-800 hover:bg-white rounded-lg"
                                  aria-label="영상 열기"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingEventId ? '연주회·콩쿠르 수정' : '연주회·콩쿠르 등록'}
        intent="form"
      >
        <form onSubmit={handleSubmitEvent} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">행사명 *</label>
            <Input
              type="text"
              required
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="예: 가을 정기 연주회 / 원내 콩쿠르"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">일정 *</label>
              <Input
                type="date"
                required
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">유형 *</label>
              <Select
                selectSize="sm"
                value={formType}
                onChange={(e) => setFormType(e.target.value as 'concert' | 'competition')}
              >
                <option value="concert">연주회</option>
                <option value="competition">콩쿠르</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              참가비 (원, 무료는 0원)
            </label>
            <CurrencyInput value={formFee} onChange={setFormFee} placeholder="0" />
            <p className="text-[11px] text-slate-400 mt-1">
              월 청구 부대비용 합산 설정을 켠 경우, 참가 확정 회원 청구서에 자동 반영됩니다.
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">설명</label>
            <Textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              rows={3}
              placeholder="장소, 프로그램, 준비 사항, 접수 마감일 등"
            />
          </div>
          <Button
            variant="primary"
            type="submit"
            className="w-full min-h-[44px] text-sm font-bold rounded-xl"
          >
            {editingEventId ? '수정 저장' : '등록'}
          </Button>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(previewAward)}
        onClose={() => setPreviewAward(null)}
        title={
          previewAward
            ? `상장/참가증 미리보기 · ${previewAward.entry.participantName}`
            : '상장/참가증 미리보기'
        }
        maxWidth="lg"
      >
        {previewAward && (
          <div className="p-5 space-y-3">
            <div
              className="max-w-md mx-auto border border-slate-200 rounded-xl overflow-hidden bg-white"
              dangerouslySetInnerHTML={{
                __html: renderContestSvgAward(previewAward.contest, previewAward.entry),
              }}
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => {
                  const ok = downloadContestSvgAward(previewAward.contest, previewAward.entry);
                  if (ok) {
                    showToast('SVG 상장 파일이 다운로드되었습니다.', 'success');
                  } else {
                    showToast('파일 다운로드를 지원하지 않는 환경입니다.', 'warning');
                  }
                }}
              >
                SVG 다운로드
              </Button>
              <Button
                type="button"
                variant="primary"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  const ok = printContestSvgAwards(previewAward.contest, [previewAward.entry]);
                  if (!ok) {
                    showToast('팝업이 차단되어 인쇄 창을 열 수 없습니다.', 'warning');
                  }
                }}
              >
                인쇄
              </Button>
              <Button type="button" variant="secondary" onClick={() => setPreviewAward(null)}>
                닫기
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={Boolean(noticeModal)}
        onClose={() => setNoticeModal(null)}
        title="안내문 복사 도우미"
        maxWidth="lg"
      >
        {noticeModal && (
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'recruitment', label: '모집/신청 안내' },
                  { id: 'rehearsal', label: '리허설·순서 안내' },
                  { id: 'congrats', label: '마무리·축하 인사' },
                ] as const
              ).map((tab) => (
                <Button
                  key={tab.id}
                  type="button"
                  size="sm"
                  variant={noticeModal.template === tab.id ? 'primary' : 'outline'}
                  onClick={() => handleSwitchNoticeTemplate(tab.id)}
                >
                  {tab.label}
                </Button>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              외부 알림톡 발송 없이 무료로 복사해 카카오톡·문자에 바로 붙여넣을 수 있습니다. 필요에 맞게 문구를 수정하세요.
            </p>
            <Textarea
              value={noticeModal.text}
              onChange={(e) =>
                setNoticeModal((prev) => (prev ? { ...prev, text: e.target.value } : null))
              }
              rows={11}
              className="font-sans text-xs leading-relaxed"
            />
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setNoticeModal(null)}>
                닫기
              </Button>
              <Button
                type="button"
                variant="primary"
                leftIcon={<Copy className="w-4 h-4" />}
                onClick={() => {
                  void copyText(noticeModal.text).then((ok) => {
                    if (ok) {
                      showToast('안내문이 클립보드에 복사되었습니다.', 'success');
                    } else {
                      showToast('안내문 복사에 실패했습니다. 권한을 확인해 주세요.', 'error');
                    }
                  });
                }}
              >
                문구 복사
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
