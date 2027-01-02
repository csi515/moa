import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Clock,
  FileText,
  Palette,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { showToast } from '@/shared/feedback/uiFeedback';
import { LocalStorageNoticeBanner } from '@/shared/components';
import {
  AlertBanner,
  Button,
  EmptyState,
  FormField,
  FormModal,
  FORM_CONTROL_CLASS,
  Input,
  PageListSkeleton,
  Select,
} from '@/shared/components/ui';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { useAsyncLock } from '@/shared/hooks';
import { useDirtyFormGuard } from '@/shared/hooks/useDirtyFormGuard';
import { formatCurrency } from '@/utils/formatters';
import { todayIsoLocal } from '@/shared/utils/localDate';
import {
  normalizeTreatmentEntry,
  predictNextVisitDate,
  type NormalizedTreatmentEntry,
  type RawTreatmentInput,
} from '../domain/treatmentChartEngine';
import {
  deleteTreatmentChartEntry,
  listTreatmentChartEntries,
  saveTreatmentChartEntry,
} from '../services/treatmentChartStorage';

const TREATMENT_CATEGORIES = [
  '피부 재생 케어',
  '수분 진정 케어',
  '윤곽 · 리프팅',
  '헤어 염색 & 케어',
  '헤어 펌 & 커트',
  '젤네일 아트',
  '속눈썹 & 왁싱',
  '타투 & 반영구',
  '반려동물 위생 미용',
] as const;

export const TreatmentChartManagementView: React.FC = () => {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  const [entries, setEntries] = useState<NormalizedTreatmentEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncedToServer, setSyncedToServer] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { withLock, isLocked: busy } = useAsyncLock();

  const loadEntries = useCallback(async () => {
    if (!orgId) {
      setEntries([]);
      setSyncedToServer(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const res = await listTreatmentChartEntries(orgId);
      setEntries(res.entries);
      setSyncedToServer(res.syncedToServer);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : '시술 차트를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  const handleCreated = async (newEntry: NormalizedTreatmentEntry) => {
    if (!orgId) {
      showToast('사업장 정보를 찾을 수 없습니다.', 'error');
      return;
    }
    await withLock(async () => {
      try {
        const res = await saveTreatmentChartEntry(orgId, newEntry);
        setEntries((prev) => [res.entry, ...prev.filter((item) => item.id !== res.entry.id)]);
        setSyncedToServer(res.syncedToServer);
        setIsModalOpen(false);
        showToast('시술 차트가 저장되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '시술 차트 저장에 실패했습니다.');
      }
    });
  };

  const handleDelete = async (entryId: string) => {
    if (!orgId) return;
    await withLock(async () => {
      try {
        await deleteTreatmentChartEntry(orgId, entryId);
        setEntries((prev) => prev.filter((item) => item.id !== entryId));
        showToast('시술 차트가 삭제되었습니다.', 'success');
      } catch (err) {
        showToast.error(err, '시술 차트 삭제에 실패했습니다.');
      }
    });
  };

  const filteredEntries = useMemo(() => {
    if (!searchTerm.trim()) return entries;
    const term = searchTerm.toLowerCase();
    return entries.filter(
      (e) =>
        e.customerId.toLowerCase().includes(term) ||
        e.category.toLowerCase().includes(term) ||
        e.formulaSummary.toLowerCase().includes(term) ||
        e.practitionerId.toLowerCase().includes(term)
    );
  }, [entries, searchTerm]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pt-2 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 text-rose-700 rounded-full text-xs font-semibold">
              <Palette className="w-3.5 h-3.5" />
              <span>고객 맞춤 시술 이력</span>
            </div>
            <StatusBadge status={syncedToServer ? 'success' : 'warning'} size="sm">
              {syncedToServer ? '서버 동기화' : '로컬 기록 전용'}
            </StatusBadge>
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">시술·관리 차트</h1>
          <p className="text-xs text-slate-500 mt-1">
            피부 케어 로그, 약재 배합, 네일 컬러 번호 및 재방문 주기를 관리합니다.
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={!orgId}
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setIsModalOpen(true)}
        >
          신규 시술 차트 기록
        </Button>
      </div>

      {!syncedToServer && <LocalStorageNoticeBanner featureName="시술·관리 차트" />}

      {loadError && (
        <AlertBanner variant="error" title="시술 차트 조회 실패">
          {loadError}
        </AlertBanner>
      )}

      <div className="flex items-center justify-between gap-4 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Input
            type="text"
            inputSize="sm"
            leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="고객명, 시술 카테고리, 약재 배합 검색"
          />
        </div>
        <div className="text-xs text-slate-400 font-semibold tabular-nums">
          누적 차트 <span className="text-rose-600 font-bold">{entries.length}</span>건
        </div>
      </div>

      {loading ? (
        <PageListSkeleton rows={3} />
      ) : filteredEntries.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-8 h-8" />}
          title={searchTerm.trim() ? '검색된 시술 차트가 없습니다' : '등록된 시술 차트가 없습니다'}
          description={
            searchTerm.trim()
              ? '다른 검색어로 조회하거나 검색어를 초기화해 보세요.'
              : '신규 시술 차트를 기록해 고객별 이력을 관리해 보세요.'
          }
          action={
            searchTerm.trim()
              ? { label: '검색 초기화', onClick: () => setSearchTerm('') }
              : orgId
                ? {
                    label: '신규 시술 차트 기록',
                    onClick: () => setIsModalOpen(true),
                    icon: <Plus className="w-4 h-4" />,
                  }
                : undefined
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEntries.map((entry) => {
            const prediction = predictNextVisitDate({
              lastPerformedDate: entry.performedDate,
              cycleWeeks: 4,
              currentDate: todayIsoLocal(),
            });

            return (
              <div
                key={entry.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3.5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold text-slate-900 block truncate">
                        {entry.customerId.replace('cust-', '')} 고객님
                      </span>
                      <span className="text-[11px] text-slate-400">{entry.practitionerId}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <StatusBadge status="info" size="sm">
                        {entry.category}
                      </StatusBadge>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-md"
                        disabled={busy}
                        aria-label="시술 차트 삭제"
                        onClick={() => void handleDelete(entry.id)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1.5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      시술 레시피 / 배합 특이사항
                    </span>
                    <p className="text-xs text-slate-700 leading-relaxed font-medium">
                      {entry.formulaSummary}
                    </p>
                  </div>

                  {entry.colorCodes.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] text-slate-400 font-semibold mr-1">
                        사용 컬러/코드:
                      </span>
                      {entry.colorCodes.map((code, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-mono font-bold"
                        >
                          {code.startsWith('#') && (
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/10 inline-block"
                              style={{ backgroundColor: code }}
                            />
                          )}
                          {code}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-500">
                    <span>시술 일자</span>
                    <span className="font-semibold text-slate-700 tabular-nums">
                      {entry.performedDate}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">재방문 예정</span>
                    <StatusBadge
                      status={
                        prediction.isOverdue
                          ? 'danger'
                          : prediction.isDue
                            ? 'warning'
                            : 'success'
                      }
                      size="sm"
                      icon={<Clock className="w-2.5 h-2.5" />}
                    >
                      {prediction.isOverdue
                        ? `방문 시기 초과 (${Math.abs(prediction.daysRemaining)}일)`
                        : prediction.isDue
                          ? `방문 도래 (${prediction.daysRemaining}일 남음)`
                          : `${prediction.targetVisitDate} (${prediction.daysRemaining}일 후)`}
                    </StatusBadge>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-400 text-[11px]">결제 금액</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {formatCurrency(entry.price)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <NewTreatmentModal
        isOpen={isModalOpen}
        submitting={busy}
        onClose={() => setIsModalOpen(false)}
        onCreated={handleCreated}
      />
    </div>
  );
};

interface NewModalProps {
  isOpen: boolean;
  submitting: boolean;
  onClose: () => void;
  onCreated: (entry: NormalizedTreatmentEntry) => Promise<void>;
}

const NewTreatmentModal: React.FC<NewModalProps> = ({
  isOpen,
  submitting,
  onClose,
  onCreated,
}) => {
  const [customerName, setCustomerName] = useState('');
  const [practitionerName, setPractitionerName] = useState('');
  const [category, setCategory] = useState<string>(TREATMENT_CATEGORIES[0]);
  const [formulaNotes, setFormulaNotes] = useState('');
  const [colorCodes, setColorCodes] = useState('');
  const [price, setPrice] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setCustomerName('');
    setPractitionerName('');
    setCategory(TREATMENT_CATEGORIES[0]);
    setFormulaNotes('');
    setColorCodes('');
    setPrice('');
  }, [isOpen]);

  const isDirty =
    isOpen &&
    (customerName.trim() !== '' ||
      practitionerName.trim() !== '' ||
      formulaNotes.trim() !== '' ||
      colorCodes.trim() !== '' ||
      price.trim() !== '');

  const { handleModalConfirmClose } = useDirtyFormGuard({
    isDirty,
    confirmTitle: '시술 차트 작성 중단',
    confirmMessage: '작성 중인 시술 차트가 있습니다. 창을 닫으시겠습니까?',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !formulaNotes.trim()) {
      showToast('고객명과 시술 내용을 입력해주세요.', 'warning');
      return;
    }

    const raw: RawTreatmentInput = {
      customerId: `cust-${customerName.trim()}`,
      practitionerId: practitionerName.trim() || '담당자',
      category: category.trim(),
      formulaNotes: formulaNotes.trim(),
      colorCodes: colorCodes
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      price: Number(price) || 0,
      performedAt: new Date().toISOString(),
    };

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `tc-${Date.now()}`;
    const normalized = normalizeTreatmentEntry(id, raw);
    await onCreated(normalized);
  };

  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title="신규 시술 차트 기록"
      onSubmit={handleSubmit}
      submitLabel="차트 저장"
      isSubmitting={submitting}
      submitDisabled={!customerName.trim() || !formulaNotes.trim()}
      maxWidth="md"
      dirty={isDirty}
      confirmClose={handleModalConfirmClose}
    >
      <div className="grid grid-cols-2 gap-3">
        <FormField label="고객명" required>
          <Input
            type="text"
            inputSize="sm"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="예: 김서연"
            required
          />
        </FormField>
        <FormField label="담당 시술자">
          <Input
            type="text"
            inputSize="sm"
            value={practitionerName}
            onChange={(e) => setPractitionerName(e.target.value)}
            placeholder="예: 민지 관리사"
          />
        </FormField>
      </div>

      <FormField label="시술 카테고리">
        <Select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="시술 카테고리"
        >
          {TREATMENT_CATEGORIES.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </Select>
      </FormField>

      <FormField label="약재 배합 / 레시피 메모" required>
        <textarea
          rows={3}
          value={formulaNotes}
          onChange={(e) => setFormulaNotes(e.target.value)}
          placeholder="예: 진정 앰플 5ml + LED 15분, 민감 부위 쿨링 팩"
          className={`${FORM_CONTROL_CLASS} min-h-[88px]`}
          required
        />
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="컬러/기기 코드 (쉼표 구분)">
          <Input
            type="text"
            inputSize="sm"
            value={colorCodes}
            onChange={(e) => setColorCodes(e.target.value)}
            placeholder="#991b1b, LDM-3MHz"
          />
        </FormField>
        <FormField label="시술 금액">
          <Input
            type="number"
            inputSize="sm"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="130000"
          />
        </FormField>
      </div>
    </FormModal>
  );
};
