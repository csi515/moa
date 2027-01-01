import React, { useMemo, useState } from 'react';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { Ticket, Plus } from 'lucide-react';
import { showToast } from '@/shared/feedback/uiFeedback';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { useTerminology } from '@/core/terminology';
import { ScheduleService } from '@/core/services/scheduleService';
import { storageCore } from '@/services/storage/storageApi';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { settingsStorage } from '@/services/storage/settingsStorage';
import type { SessionPass, SessionPassStatus } from '@/core/types/schedule';
import {
  type SessionPassPackage,
  DEFAULT_SESSION_PASS_PACKAGES,
} from '@/core/organizations/settingsTypes';
import { upsertLinkedIncome } from '@/capabilities/billing/finance/billingIncomeLink';
import { getPassRemaining } from '@/core/schedules/sessionPassUtils';
import { AlertBanner, EmptyState, FilterTabs, Modal, PageHeader, Button, Input, Select, StatusBadge, type FilterTabItem } from '@/shared/components';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import { formatCurrency } from '@/utils/formatters';

type PassFilter = 'active' | 'all';

const FILTERS: FilterTabItem<PassFilter>[] = [
  { id: 'active', label: '사용 중' },
  { id: 'all', label: '전체' },
];

const STATUS_LABEL: Record<SessionPassStatus, string> = {
  active: '사용 중',
  exhausted: '소진',
  cancelled: '취소',
};

export interface PassManagementConfig {
  accent?: string;
  accentHover?: string;
  accentText?: string;
  filterActive?: string;
  title?: string;
  description?: string;
  createLabel?: string;
  emptyTitle?: string;
  customerLabel?: string;
  passName?: string;
  defaultPassLabel?: string;
  defaultTotalSessions?: number;
  preferSessionPassStudents?: boolean;
  billingModeChangeNotice?: string;
}

export interface PassManagementViewProps extends PassManagementConfig {
  config?: PassManagementConfig;
  /** 허브 등 상위 PageHeader가 있을 때 자식 제목바 생략 */
  embedded?: boolean;
}

const DEFAULT_CONFIG: Required<PassManagementConfig> = {
  accent: 'bg-teal-600',
  accentHover: 'hover:bg-teal-700',
  accentText: 'text-teal-600',
  filterActive: 'bg-teal-600 text-white',
  title: '이용권 관리',
  description:
    '횟수제 이용권을 등록하고 잔여 횟수를 관리합니다. 수업 완료 시 1회 차감되며 서버와 자동 동기화됩니다.',
  createLabel: '이용권 등록',
  emptyTitle: '이용권이 없습니다',
  customerLabel: '회원',
  passName: '이용권',
  defaultPassLabel: '10회 이용권',
  defaultTotalSessions: 10,
  preferSessionPassStudents: false,
  billingModeChangeNotice: '',
};

export const PassManagementView: React.FC<PassManagementViewProps> = (props) => {
  const { config: explicitConfig, embedded = false, ...directProps } = props;
  const { setActiveTab } = useApp();
  const { t } = useTerminology();

  const cfg: Required<PassManagementConfig> = useMemo(() => {
    const merged: PassManagementConfig = {
      ...DEFAULT_CONFIG,
      ...explicitConfig,
    };
    for (const [key, value] of Object.entries(directProps)) {
      if (value !== undefined) {
        (merged as Record<string, unknown>)[key] = value;
      }
    }
    // If explicit config didn't set customerLabel, use terminology
    if (!explicitConfig?.customerLabel && !directProps.customerLabel) {
      merged.customerLabel = t('customer.singular', '회원');
    }
    return merged as Required<PassManagementConfig>;
  }, [explicitConfig, directProps, t]);

  const refreshKey = useStorageRefresh('sessionPasses');
  const [filter, setFilter] = useState<PassFilter>('active');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cancelTargetPass, setCancelTargetPass] = useState<SessionPass | null>(null);

  const [memberId, setMemberId] = useState('');
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [label, setLabel] = useState(cfg.defaultPassLabel);
  const [totalSessions, setTotalSessions] = useState(cfg.defaultTotalSessions);
  const [price, setPrice] = useState<number>(0);
  const [linkIncome, setLinkIncome] = useState(true);
  const [expiresAt, setExpiresAt] = useState('');
  const [memo, setMemo] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const packages: SessionPassPackage[] = useMemo(() => {
    const settings = settingsStorage.getSettings();
    return settings.sessionPassPackages && settings.sessionPassPackages.length > 0
      ? settings.sessionPassPackages
      : DEFAULT_SESSION_PASS_PACKAGES;
  }, [isModalOpen]);

  const members = useMemo(() => {
    const list = rosterStorage.getStudents().filter((s) => s.status === 'active');
    if (!cfg.preferSessionPassStudents) return list;
    return [...list].sort((a, b) => {
      const aPass = a.billingMode === 'session_pass' ? 0 : 1;
      const bPass = b.billingMode === 'session_pass' ? 0 : 1;
      return aPass - bPass || a.name.localeCompare(b.name, 'ko');
    });
  }, [refreshKey, cfg.preferSessionPassStudents]);

  const passes = useMemo(() => ScheduleService.getSessionPasses(), [refreshKey]);

  const filtered = useMemo(() => {
    const list = [...passes].sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt));
    if (filter === 'active') return list.filter((p) => p.status === 'active' && getPassRemaining(p) > 0);
    return list;
  }, [passes, filter]);

  const openCreate = () => {
    const defaultPkg = packages[0];
    if (defaultPkg) {
      setSelectedPkgId(defaultPkg.id);
      setLabel(defaultPkg.name);
      setTotalSessions(defaultPkg.sessions);
      setPrice(defaultPkg.price);
    } else {
      setSelectedPkgId('');
      setLabel(cfg.defaultPassLabel);
      setTotalSessions(cfg.defaultTotalSessions);
      setPrice(0);
    }
    setLinkIncome(true);
    const preferred = members.find((m) => m.billingMode === 'session_pass') || members[0];
    setMemberId(preferred?.id || '');
    setExpiresAt('');
    setMemo('');
    setIsModalOpen(true);
  };

  const handlePackageChange = (pkgId: string) => {
    setSelectedPkgId(pkgId);
    if (!pkgId) return;
    const target = packages.find((p) => p.id === pkgId);
    if (target) {
      setLabel(target.name);
      setTotalSessions(target.sessions);
      setPrice(target.price);
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const member = members.find((m) => m.id === memberId);
    if (!member) {
      showToast(`${cfg.customerLabel}을(를) 선택해 주세요.`, 'warning');
      return;
    }
    if (totalSessions < 1) {
      showToast('횟수는 1회 이상이어야 합니다.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const savedPass = ScheduleService.saveSessionPass({
        customerId: member.id,
        customerName: member.name,
        label: label.trim() || cfg.defaultPassLabel,
        totalSessions,
        usedSessions: 0,
        status: 'active',
        purchasedAt: new Date().toISOString(),
        expiresAt: expiresAt ? `${expiresAt}T23:59:59` : undefined,
        memo: memo.trim() || undefined,
        price: price > 0 ? price : undefined,
      });

      if (linkIncome && price > 0) {
        upsertLinkedIncome({
          sourceType: 'session_pass',
          paymentId: savedPass.id,
          date: todayIsoLocal(),
          amount: price,
          paymentMethod: 'card',
          description: `${member.name} - ${savedPass.label} 발급 수납`,
          payer: member.name,
          category: 'session',
        });
      }

      if (member.billingMode !== 'session_pass') {
        rosterStorage.saveStudent({
          ...member,
          billingMode: 'session_pass',
        });
        showToast(
          cfg.billingModeChangeNotice || `${cfg.passName}이 등록되었습니다.`,
          'success'
        );
      } else {
        showToast(`${cfg.passName}이 등록되었습니다.`, 'success');
      }

      setIsModalOpen(false);
      setMemberId('');
      setMemo('');
      storageCore.notify(STORAGE_KEYS.SESSION_PASSES);
    } finally {
      setIsSubmitting(false);
    }
  };

  const executeCancelPass = (pass: SessionPass) => {
    ScheduleService.saveSessionPass({ ...pass, status: 'cancelled' });
    showToast(`${cfg.passName}을 취소했습니다.`, 'info');
  };

  const createButton = (
    <Button
      type="button"
      variant="primary"
      size="default"
      onClick={openCreate}
      className={`gap-1.5 ${cfg.accent} ${cfg.accentHover} text-white text-sm font-bold rounded-xl shadow-xs`}
    >
      <Plus className="w-4 h-4" />
      <span>{cfg.createLabel}</span>
    </Button>
  );

  return (
    <div className={embedded ? 'max-w-6xl mx-auto w-full space-y-4 pb-2' : 'max-w-6xl mx-auto w-full space-y-4 pb-4'}>
      {!embedded ? (
        <PageHeader
          icon={<Ticket className="w-5 h-5" />}
          iconClassName={cfg.accentText}
          title={cfg.title}
          description={cfg.description}
          actions={createButton}
        />
      ) : (
        <div className="flex justify-end">{createButton}</div>
      )}

      <FilterTabs tabs={FILTERS} active={filter} onChange={setFilter} activeClassName={cfg.filterActive} />

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Ticket className="w-10 h-10" />}
          title={members.length === 0 ? `등록된 ${cfg.customerLabel}이(가) 없습니다` : cfg.emptyTitle}
          description={
            members.length === 0
              ? `${cfg.customerLabel}을(를) 먼저 등록해야 ${cfg.passName}을 발급할 수 있습니다.`
              : `${cfg.createLabel} 버튼을 눌러 첫 ${cfg.passName}을 발급해 보세요.`
          }
          action={
            members.length === 0
              ? {
                  label: `${cfg.customerLabel} 등록하러 가기`,
                  onClick: () => setActiveTab('students'),
                }
              : {
                  label: cfg.createLabel,
                  onClick: openCreate,
                  icon: <Plus className="w-4 h-4" />,
                }
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((pass) => {
            const remaining = getPassRemaining(pass);
            return (
              <div key={pass.id} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-slate-900">{pass.customerName}</p>
                      {typeof pass.price === 'number' && pass.price > 0 && (
                        <StatusBadge status="success" size="sm" className="tabular-nums">
                          {formatCurrency(pass.price)}
                        </StatusBadge>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mt-0.5 font-medium">{pass.label}</p>
                    <p className={`text-xs font-semibold mt-1 tabular-nums ${cfg.accentText}`}>
                      잔여 {remaining}회 / 전체 {pass.totalSessions}회
                      {pass.expiresAt ? ` · ~${pass.expiresAt.slice(0, 10)}` : ''}
                    </p>
                    {pass.memo && <p className="text-[11px] text-slate-400 mt-1">{pass.memo}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 items-center">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                      {STATUS_LABEL[pass.status]}
                    </span>
                    {pass.status === 'active' && (
                      <Button
                        type="button"
                        variant="outline"
                        size="default"
                        onClick={() => setCancelTargetPass(pass)}
                        className="px-3 py-1.5 text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 rounded-lg"
                      >
                        취소
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 회차권 등록 모달 */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={`${cfg.passName} 등록`}
      >
        <form onSubmit={handleCreate} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {cfg.customerLabel} *
            </label>
            {members.length === 0 ? (
              <AlertBanner variant="warning">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>재원 중인 {cfg.customerLabel}이(가) 없어 {cfg.passName}을 연결할 수 없습니다.</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsModalOpen(false);
                      setActiveTab('students');
                    }}
                  >
                    {cfg.customerLabel} 등록 이동
                  </Button>
                </div>
              </AlertBanner>
            ) : (
              <Select
                selectSize="md"
                required
                value={memberId}
                onChange={(e) => setMemberId(e.target.value)}
                aria-label={cfg.customerLabel}
                className="bg-white"
              >
                <option value="">선택</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {m.billingMode === 'session_pass' ? ' · 회차권' : ''}
                  </option>
                ))}
              </Select>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              회차권 패키지 퀵 선택
            </label>
            <Select
              selectSize="md"
              value={selectedPkgId}
              onChange={(e) => handlePackageChange(e.target.value)}
              aria-label="회차권 패키지 퀵 선택"
              className="tabular-nums"
            >
              <option value="">직접 입력 (커스텀)</option>
              {packages.map((pkg) => (
                <option key={pkg.id} value={pkg.id}>
                  {pkg.name} ({pkg.sessions}회 · {formatCurrency(pkg.price)})
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {cfg.passName} 이름
            </label>
            <Input
              type="text"
              inputSize="md"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="text-sm rounded-xl"
              placeholder={cfg.defaultPassLabel}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">총 횟수 *</label>
              <Input
                type="number"
                inputSize="md"
                min={1}
                required
                value={totalSessions}
                onChange={(e) => setTotalSessions(Number(e.target.value) || 1)}
                className="text-sm rounded-xl tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">만료일</label>
              <Input
                type="date"
                inputSize="md"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="text-sm rounded-xl tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              판매 / 결제 금액 (₩)
            </label>
            <CurrencyInput
              value={price}
              onChange={setPrice}
              showQuickButtons
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={linkIncome}
                onChange={(e) => setLinkIncome(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-slate-800 focus:ring-blue-500"
              />
              <span>
                <span className="block text-xs font-bold text-slate-800">
                  발급 시 수납 완료 처리 및 재무 수입 연동
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  체크 시 당일 수입 원장에 회차권 판매 금액이 자동으로 등록되어 재무 요약에 반영됩니다.
                </span>
              </span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">메모</label>
            <Input
              type="text"
              inputSize="md"
              value={memo}
              onChange={(e) => setMemo(e.target.value)}
              className="text-sm rounded-xl"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={isSubmitting}
            className={`w-full ${cfg.accent} ${cfg.accentHover} text-white font-bold rounded-xl shadow-xs`}
          >
            {isSubmitting ? '등록 처리 중...' : '저장'}
          </Button>
        </form>
      </Modal>

      {/* 회차권 취소 안전 이중 확인 다이얼로그 */}
      {cancelTargetPass && (
        <ConfirmDialog
          options={{
            title: `${cancelTargetPass.customerName}의 ${cfg.passName} 취소`,
            message: `해당 ${cfg.passName} (${cancelTargetPass.label})을 취소하시겠습니까?\n취소 후에는 다시 활성화할 수 없습니다.`,
            confirmText: '취소 처리',
            cancelText: '돌아가기',
            isDestructive: true,
            onConfirm: () => {
              executeCancelPass(cancelTargetPass);
              setCancelTargetPass(null);
            },
            onCancel: () => setCancelTargetPass(null),
          }}
          onDismiss={() => setCancelTargetPass(null)}
        />
      )}
    </div>
  );
};
