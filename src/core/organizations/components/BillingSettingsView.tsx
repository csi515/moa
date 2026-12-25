import { useState, type FC } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { StorageService } from '@/services/storage';
import {
  Button,
  FormField,
  FormModal,
  FORM_CONTROL_CLASS,
  Select,
  SettingsCard,
} from '@/shared/components/ui';
import {
  type AcademySettings,
  type SessionPassPackage,
  type FinanceCategoryOption,
  DEFAULT_SESSION_PASS_PACKAGES,
} from '../settingsTypes';
import {
  Wallet,
  BookOpen,
  Plus,
  Trash2,
  Ticket,
  Check,
  Tags,
  RotateCcw,
  Pencil,
  Building,
} from 'lucide-react';
import { getIndustryPlugin } from '@/core/industry/pluginHost';
import {
  defaultExpenseCategories,
  defaultIncomeCategories,
} from '@/core/industry/defaultExpenseCategories';
import { CurrencyInput } from '@/shared/components/CurrencyInput';
import {
  getCustomerLabel,
  getFeeLabel,
  getBankAccountPlaceholder,
  supportsDeposit as industrySupportsDeposit,
  showsTextbooksLink as industryShowsTextbooksLink,
} from '@/core/industry/industryUi';
import { renderStaffHoursFields } from '@/core/staff/staffUi';
import { useModuleLabels } from '@/core/labels';
import * as orgService from '@/core/organizations/services/organizationService';
import { buildWorkplaceSettingsSavePayload } from '../workplaceSettingsSave';
import { getConfiguredRooms } from '../utils/academyRooms';
import { formatCurrency } from '@/utils/formatters';

type BankInfoState = {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
};

function parseBankAccount(rawValue: unknown): BankInfoState {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) return { bankName: '', accountNumber: '', accountHolder: '' };

  const match = raw.match(/^([^\d]+)?\s*([0-9-]+)\s*(?:\(([^)]+)\)|(.*))?$/);
  if (match) {
    return {
      bankName: (match[1] || '').trim(),
      accountNumber: (match[2] || '').trim(),
      accountHolder: (match[3] || match[4] || '').trim(),
    };
  }
  const parts = raw.split(/\s+/).filter(Boolean);
  return {
    bankName: parts[0] || '',
    accountNumber: parts[1] || '',
    accountHolder: parts.slice(2).join(' ').replace(/[()]/g, '').trim(),
  };
}

function formatBankAccount(info: BankInfoState): string {
  return [
    info.bankName,
    info.accountNumber,
    info.accountHolder ? `(${info.accountHolder})` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
}

type ActiveBillingModal = 'policy' | 'packages' | 'bank' | 'categories' | null;

interface CategoryEditorPanelProps {
  title: string;
  description: string;
  placeholder: string;
  categories: FinanceCategoryOption[];
  draftLabel: string;
  onDraftLabelChange: (val: string) => void;
  onAdd: () => void;
  onUpdate: (value: string, label: string) => void;
  onRemove: (value: string) => void;
  onReset: () => void;
}

const CategoryEditorPanel: FC<CategoryEditorPanelProps> = ({
  title,
  description,
  placeholder,
  categories,
  draftLabel,
  onDraftLabelChange,
  onAdd,
  onUpdate,
  onRemove,
  onReset,
}) => (
  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4">
    <div className="flex items-center justify-between pb-2 border-b border-slate-200">
      <div>
        <h4 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
          <span>{title}</span>
          <span className="text-xs font-normal text-slate-400">({categories.length}개)</span>
        </h4>
        <p className="text-[11px] text-slate-500 mt-0.5">{description}</p>
      </div>
      <button
        type="button"
        onClick={onReset}
        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
      >
        <RotateCcw className="w-3 h-3" />
        <span>기본값 복원</span>
      </button>
    </div>

    <div className="flex items-center gap-2">
      <input
        type="text"
        placeholder={placeholder}
        value={draftLabel}
        onChange={(e) => onDraftLabelChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onAdd();
          }
        }}
        className="flex-1 h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
      />
      <Button
        type="button"
        variant="primary"
        size="sm"
        leftIcon={<Plus className="w-3.5 h-3.5" />}
        onClick={onAdd}
      >
        추가
      </Button>
    </div>

    <div className="border border-slate-200 rounded-lg bg-white overflow-hidden divide-y divide-slate-100 max-h-60 overflow-y-auto">
      {categories.map((cat) => (
        <div
          key={cat.value}
          className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50/70 transition-colors"
        >
          <input
            type="text"
            value={cat.label}
            onChange={(e) => onUpdate(cat.value, e.target.value)}
            className="flex-1 h-8 px-2 text-xs bg-transparent border-0 font-medium text-slate-800 focus:bg-white focus:ring-1 focus:ring-slate-900 rounded"
          />
          <button
            type="button"
            onClick={() => onRemove(cat.value)}
            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-colors cursor-pointer"
            title="카테고리 삭제"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  </div>
);

export const BillingSettingsView: FC = () => {
  const { showToast, triggerRefresh, setActiveTab } = useApp();
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const feeLabel = getFeeLabel(industry);
  const org = useOrganization();
  const depositSupported = industrySupportsDeposit(industry);
  const textbooksLinkVisible = industryShowsTextbooksLink(industry);
  const bankAccountPlaceholder = getBankAccountPlaceholder(industry);

  const [settings, setSettings] = useState<AcademySettings>(
    () => StorageService.getSettings() ?? ({} as AcademySettings)
  );
  const [expenseCategories, setExpenseCategories] = useState<FinanceCategoryOption[]>(() => {
    if (Array.isArray(settings?.customExpenseCategories) && settings.customExpenseCategories.length > 0) {
      return settings.customExpenseCategories;
    }
    const owned = getIndustryPlugin(industry).getExpenseCategories?.();
    const source = owned ?? defaultExpenseCategories();
    return source.map((c) => ({ value: c.value, label: c.label }));
  });
  const [incomeCategories, setIncomeCategories] = useState<FinanceCategoryOption[]>(() => {
    if (Array.isArray(settings?.customIncomeCategories) && settings.customIncomeCategories.length > 0) {
      return settings.customIncomeCategories;
    }
    const owned = getIndustryPlugin(industry).getIncomeCategories?.();
    const source = owned ?? defaultIncomeCategories();
    return source.map((c) => ({ value: c.value, label: c.label }));
  });

  const passPackages: SessionPassPackage[] =
    Array.isArray(settings?.sessionPassPackages) && settings.sessionPassPackages.length > 0
      ? settings.sessionPassPackages
      : DEFAULT_SESSION_PASS_PACKAGES;

  // 모달 편집용 Draft 상태
  const [activeModal, setActiveModal] = useState<ActiveBillingModal>(null);
  const [draftSettings, setDraftSettings] = useState<AcademySettings>(settings);
  const [draftBankInfo, setDraftBankInfo] = useState<BankInfoState>(() =>
    parseBankAccount(settings?.bankAccount)
  );
  const [draftIncomeCats, setDraftIncomeCats] = useState<FinanceCategoryOption[]>(incomeCategories);
  const [draftExpenseCats, setDraftExpenseCats] = useState<FinanceCategoryOption[]>(expenseCategories);
  const [newExpenseLabel, setNewExpenseLabel] = useState('');
  const [newIncomeLabel, setNewIncomeLabel] = useState('');
  const [draftBaseline, setDraftBaseline] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const draftPassPackages: SessionPassPackage[] =
    Array.isArray(draftSettings?.sessionPassPackages) && draftSettings.sessionPassPackages.length > 0
      ? draftSettings.sessionPassPackages
      : DEFAULT_SESSION_PASS_PACKAGES;

  const openModal = (which: Exclude<ActiveBillingModal, null>) => {
    setDraftSettings(settings);
    const parsedBank = parseBankAccount(settings?.bankAccount);
    setDraftBankInfo(parsedBank);
    setDraftIncomeCats(incomeCategories);
    setDraftExpenseCats(expenseCategories);
    setNewIncomeLabel('');
    setNewExpenseLabel('');

    if (which === 'policy') {
      setDraftBaseline(
        JSON.stringify({
          defaultBillingMode: settings.defaultBillingMode || 'monthly',
          defaultTuitionFee: settings.defaultTuitionFee,
          defaultPaymentDay: settings.defaultPaymentDay,
          includeExtrasInMonthlyInvoice: settings.includeExtrasInMonthlyInvoice === true,
          depositEnabled: settings.depositEnabled === true,
          depositAmount: settings.depositAmount ?? 0,
          staffHours: settings.staffHours || [],
        })
      );
    } else if (which === 'packages') {
      setDraftBaseline(JSON.stringify(passPackages));
    } else if (which === 'bank') {
      setDraftBaseline(JSON.stringify(parsedBank));
    } else {
      setDraftBaseline(JSON.stringify({ incomeCategories, expenseCategories }));
    }
    setActiveModal(which);
  };

  const isModalDirty = (() => {
    if (!activeModal || !draftBaseline) return false;
    if (activeModal === 'policy') {
      return (
        JSON.stringify({
          defaultBillingMode: draftSettings.defaultBillingMode || 'monthly',
          defaultTuitionFee: draftSettings.defaultTuitionFee,
          defaultPaymentDay: draftSettings.defaultPaymentDay,
          includeExtrasInMonthlyInvoice: draftSettings.includeExtrasInMonthlyInvoice === true,
          depositEnabled: draftSettings.depositEnabled === true,
          depositAmount: draftSettings.depositAmount ?? 0,
          staffHours: draftSettings.staffHours || [],
        }) !== draftBaseline
      );
    }
    if (activeModal === 'packages') {
      return JSON.stringify(draftPassPackages) !== draftBaseline;
    }
    if (activeModal === 'bank') {
      return JSON.stringify(draftBankInfo) !== draftBaseline;
    }
    return (
      JSON.stringify({ incomeCategories: draftIncomeCats, expenseCategories: draftExpenseCats }) !==
      draftBaseline
    );
  })();

  const persistSettings = async (
    nextSettings: AcademySettings,
    nextIncome: FinanceCategoryOption[],
    nextExpense: FinanceCategoryOption[],
    successMessage: string
  ) => {
    setIsSaving(true);
    try {
      const merged: AcademySettings = {
        ...nextSettings,
        customIncomeCategories: nextIncome,
        customExpenseCategories: nextExpense,
      };

      if (org.currentOrganization) {
        await orgService.updateOrganization(org.currentOrganization.id, {
          settings: buildWorkplaceSettingsSavePayload(merged, {
            displayAddress: merged.address || '',
            rooms: getConfiguredRooms(merged),
          }),
        });
        await org.refreshOrganizations();
      }

      StorageService.saveSettings(merged);
      setSettings(merged);
      setIncomeCategories(nextIncome);
      setExpenseCategories(nextExpense);
      triggerRefresh();
      showToast(successMessage, 'success');
      setActiveModal(null);
    } catch (err) {
      showToast.error(err, '수납 설정 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  // Draft helpers: 회차권 상품
  const handleAddDraftPackage = () => {
    const newPkg: SessionPassPackage = {
      id: `pkg-${Date.now()}`,
      name: `신규 이용권 (${draftPassPackages.length + 1})`,
      sessions: 10,
      price: 200000,
    };
    setDraftSettings((prev) => ({
      ...prev,
      sessionPassPackages: [...draftPassPackages, newPkg],
    }));
  };

  const handleUpdateDraftPackage = (id: string, patch: Partial<SessionPassPackage>) => {
    setDraftSettings((prev) => ({
      ...prev,
      sessionPassPackages: draftPassPackages.map((pkg) =>
        pkg.id === id ? { ...pkg, ...patch } : pkg
      ),
    }));
  };

  const handleDeleteDraftPackage = (id: string) => {
    if (draftPassPackages.length <= 1) {
      showToast('최소 1개 이상의 회차권 상품이 필요합니다.', 'warning');
      return;
    }
    setDraftSettings((prev) => ({
      ...prev,
      sessionPassPackages: draftPassPackages.filter((pkg) => pkg.id !== id),
    }));
  };

  // Draft helpers: 장부 카테고리
  const handleAddDraftExpenseCategory = () => {
    const trimmed = newExpenseLabel.trim();
    if (!trimmed) return;
    if (draftExpenseCats.some((c) => c.label === trimmed)) {
      showToast('이미 존재하는 지출 카테고리입니다.', 'warning');
      return;
    }
    setDraftExpenseCats([...draftExpenseCats, { value: `custom_exp_${Date.now()}`, label: trimmed }]);
    setNewExpenseLabel('');
  };

  const handleRemoveDraftExpenseCategory = (value: string) => {
    if (draftExpenseCats.length <= 1) {
      showToast('최소 1개 이상의 지출 카테고리가 필요합니다.', 'warning');
      return;
    }
    setDraftExpenseCats(draftExpenseCats.filter((c) => c.value !== value));
  };

  const handleResetDraftExpenseCategories = () => {
    const owned = getIndustryPlugin(industry).getExpenseCategories?.();
    const source = owned ?? defaultExpenseCategories();
    setDraftExpenseCats(source.map((c) => ({ value: c.value, label: c.label })));
    showToast('지출 카테고리가 기본값으로 복원되었습니다.', 'info');
  };

  const handleAddDraftIncomeCategory = () => {
    const trimmed = newIncomeLabel.trim();
    if (!trimmed) return;
    if (draftIncomeCats.some((c) => c.label === trimmed)) {
      showToast('이미 존재하는 수입 카테고리입니다.', 'warning');
      return;
    }
    setDraftIncomeCats([...draftIncomeCats, { value: `custom_inc_${Date.now()}`, label: trimmed }]);
    setNewIncomeLabel('');
  };

  const handleRemoveDraftIncomeCategory = (value: string) => {
    if (draftIncomeCats.length <= 1) {
      showToast('최소 1개 이상의 수입 카테고리가 필요합니다.', 'warning');
      return;
    }
    setDraftIncomeCats(draftIncomeCats.filter((c) => c.value !== value));
  };

  const handleResetDraftIncomeCategories = () => {
    setDraftIncomeCats(defaultIncomeCategories().map((c) => ({ value: c.value, label: c.label })));
    showToast('수입 카테고리가 기본값으로 복원되었습니다.', 'info');
  };

  const billingMode = settings.defaultBillingMode || 'monthly';
  const savedBankText =
    typeof settings?.bankAccount === 'string' && settings.bankAccount.trim()
      ? settings.bankAccount.trim()
      : '';

  return (
    <div className="space-y-6 max-w-4xl">
      {/* 1. 수강료 및 수납 기본 정책 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title={`${feeLabel} 및 수납 기본 정책`}
        icon={<Wallet className="w-4 h-4 text-slate-700" />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={() => openModal('policy')}
          >
            수정
          </Button>
        }
      >
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/50 px-4 text-sm">
          <div className="flex items-center justify-between py-2.5">
            <span className="text-xs font-semibold text-slate-500">기본 수강 형태</span>
            <span className="font-bold text-slate-900">
              {billingMode === 'session_pass' ? '회차권 (출석 시 1회 차감)' : '월회비 (매월 정기 청구)'}
            </span>
          </div>
          {billingMode === 'monthly' && (
            <>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs font-semibold text-slate-500">기본 월 {feeLabel}</span>
                <span className="font-bold text-slate-900 tabular-nums">
                  {formatCurrency(settings.defaultTuitionFee || 0)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs font-semibold text-slate-500">기본 정기 결제일</span>
                <span className="font-semibold text-slate-900">매월 {settings.defaultPaymentDay || 1}일</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs font-semibold text-slate-500">월 청구에 교재·연주회비 합산</span>
                <span className="font-semibold text-slate-900">
                  {settings.includeExtrasInMonthlyInvoice ? '사용함' : '사용 안 함'}
                </span>
              </div>
            </>
          )}
          {depositSupported && (
            <div className="flex items-center justify-between py-2.5">
              <span className="text-xs font-semibold text-slate-500">온라인 예약금</span>
              <span className="font-semibold text-slate-900 tabular-nums">
                {settings.depositEnabled
                  ? `${formatCurrency(settings.depositAmount ?? 0)} 사용`
                  : '사용 안 함'}
              </span>
            </div>
          )}
        </div>

        {textbooksLinkVisible && (
          <button
            type="button"
            onClick={() => setActiveTab('textbooks')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline min-h-[36px]"
          >
            <BookOpen className="w-4 h-4 text-slate-500" />
            사용 교재 및 판매가는 교재 관리에서 설정
          </button>
        )}
      </SettingsCard>

      {/* 2. 회차권 상품 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title={`회차권(이용권) 상품 및 가격 (${passPackages.length}개)`}
        icon={<Ticket className="w-4 h-4 text-slate-700" />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={() => openModal('packages')}
          >
            관리
          </Button>
        }
      >
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/50 px-4">
          {passPackages.map((pkg, idx) => (
            <div key={pkg.id || idx} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span className="font-semibold text-slate-900 truncate">{pkg.name}</span>
              <span className="text-xs font-bold text-slate-700 tabular-nums shrink-0">
                {pkg.sessions}회 · {formatCurrency(pkg.price)}
              </span>
            </div>
          ))}
        </div>
      </SettingsCard>

      {/* 3. 수납용 계좌번호 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title="수납용 계좌번호 안내"
        icon={<Building className="w-4 h-4 text-slate-700" />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={() => openModal('bank')}
          >
            수정
          </Button>
        }
      >
        <div className="rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 text-sm">
          {savedBankText ? (
            <span className="font-mono font-semibold text-slate-900">{savedBankText}</span>
          ) : (
            <span className="text-slate-400">등록된 계좌 정보가 없습니다.</span>
          )}
        </div>
      </SettingsCard>

      {/* 4. 학원 장부 카테고리 요약 카드 */}
      <SettingsCard
        className="sm:p-6"
        title="학원 장부 카테고리 관리 (수입 · 지출)"
        icon={<Tags className="w-4 h-4 text-slate-700" />}
        action={
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Pencil className="w-3.5 h-3.5" />}
            onClick={() => openModal('categories')}
          >
            관리
          </Button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-800">수입 카테고리 ({incomeCategories.length}개)</p>
            <div className="flex flex-wrap gap-1.5">
              {incomeCategories.map((cat) => (
                <span
                  key={cat.value}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 text-xs font-medium text-slate-700"
                >
                  {cat.label}
                </span>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 space-y-2">
            <p className="text-xs font-bold text-slate-800">지출 카테고리 ({expenseCategories.length}개)</p>
            <div className="flex flex-wrap gap-1.5">
              {expenseCategories.map((cat) => (
                <span
                  key={cat.value}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200/80 text-xs font-medium text-slate-700"
                >
                  {cat.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </SettingsCard>

      {/* 모달 1: 수납 기본 정책 */}
      <FormModal
        isOpen={activeModal === 'policy'}
        onClose={() => setActiveModal(null)}
        title={`${feeLabel} 및 수납 기본 정책 수정`}
        maxWidth="2xl"
        dirty={isModalDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistSettings(
            draftSettings,
            incomeCategories,
            expenseCategories,
            `${feeLabel} 및 수납 기본 정책이 저장되었습니다.`
          )
        }
      >
        <div className="p-4 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="기본 수강 형태">
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: 'monthly' as const, label: '월회비', hint: '매월 정기 청구' },
                    { value: 'session_pass' as const, label: '회차권', hint: '출석 시 1회 차감' },
                  ] as const
                ).map((opt) => {
                  const active = (draftSettings.defaultBillingMode || 'monthly') === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        setDraftSettings({ ...draftSettings, defaultBillingMode: opt.value })
                      }
                      className={`relative min-h-[56px] rounded-lg border p-3 text-left transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-50/80 border-slate-900 border-[1.5px] shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`block text-xs sm:text-sm font-bold ${active ? 'text-slate-900' : 'text-slate-700'}`}>
                          {opt.label}
                        </span>
                        {active && (
                          <span className="w-4 h-4 rounded-full bg-slate-900 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <span className="block text-[11px] mt-0.5 text-slate-500">{opt.hint}</span>
                    </button>
                  );
                })}
              </div>
            </FormField>

            {(draftSettings.defaultBillingMode || 'monthly') === 'monthly' ? (
              <FormField label={`기본 월 ${feeLabel}`}>
                <CurrencyInput
                  value={draftSettings.defaultTuitionFee}
                  onChange={(val) =>
                    setDraftSettings({ ...draftSettings, defaultTuitionFee: val })
                  }
                  showQuickButtons
                />
              </FormField>
            ) : (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-3 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
                <Ticket className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block mb-0.5">회차권(이용권) 모드 활성화</span>
                  신규 {customerLabel} 등록 시 회차권 모드로 시작하며, 등록된 회차권 패키지 가격을 기준으로 이용권이 발급됩니다.
                </div>
              </div>
            )}
          </div>

          {(draftSettings.defaultBillingMode || 'monthly') === 'monthly' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField label="기본 정기 결제일">
                <Select
                  value={draftSettings.defaultPaymentDay}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      defaultPaymentDay: Number(e.target.value),
                    })
                  }
                  className="font-bold"
                >
                  <option value={1}>매월 1일</option>
                  <option value={5}>매월 5일</option>
                  <option value={10}>매월 10일</option>
                  <option value={15}>매월 15일</option>
                  <option value={20}>매월 20일</option>
                  <option value={25}>매월 25일</option>
                </Select>
              </FormField>

              <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 flex items-start gap-3">
                <input
                  type="checkbox"
                  id="includeExtrasModal"
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                  checked={draftSettings.includeExtrasInMonthlyInvoice === true}
                  onChange={(e) =>
                    setDraftSettings({
                      ...draftSettings,
                      includeExtrasInMonthlyInvoice: e.target.checked,
                    })
                  }
                />
                <label htmlFor="includeExtrasModal" className="cursor-pointer">
                  <span className="block text-xs font-bold text-slate-800">
                    월 청구에 교재·연주회비 합산 청구
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                    월회비 청구서 생성 시 미납된 교재비 및 행사 참가비를 청구서에 함께 포함합니다.
                  </span>
                </label>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3 text-[11px] text-slate-500 leading-relaxed">
              회차권 모드에서는 정기 결제일 및 교재 합산 청구 옵션을 사용하지 않으며, 출결 시 이용권 1회가 자동 차감됩니다.
            </div>
          )}

          {depositSupported && (
            <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-1 w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                  checked={draftSettings.depositEnabled === true}
                  onChange={(e) =>
                    setDraftSettings({ ...draftSettings, depositEnabled: e.target.checked })
                  }
                />
                <span>
                  <span className="block text-xs sm:text-sm font-bold text-slate-800">예약금 받기</span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    활성화 시 온라인 예약 신청 고객에게 계좌이체 안내를 자동으로 표시합니다.
                  </span>
                </span>
              </label>
              {draftSettings.depositEnabled && (
                <FormField label="예약금 금액">
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.depositAmount ?? 0}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        depositAmount: Number(e.target.value) || 0,
                      })
                    }
                    className={`${FORM_CONTROL_CLASS} h-10 max-w-xs`}
                  />
                </FormField>
              )}
              {renderStaffHoursFields({
                teachers: StorageService.getTeachers().filter((t) => t.status === 'active'),
                windows: draftSettings.staffHours || [],
                onChange: (staffHours) => setDraftSettings({ ...draftSettings, staffHours }),
              })}
            </div>
          )}
        </div>
      </FormModal>

      {/* 모달 2: 회차권 상품 관리 */}
      <FormModal
        isOpen={activeModal === 'packages'}
        onClose={() => setActiveModal(null)}
        title="회차권(이용권) 상품 및 가격 관리"
        maxWidth="2xl"
        dirty={isModalDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistSettings(
            { ...settings, sessionPassPackages: draftPassPackages },
            incomeCategories,
            expenseCategories,
            '회차권 상품 설정이 저장되었습니다.'
          )
        }
      >
        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              이용권 발급 시 선택할 수 있는 표준 패키지입니다.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleAddDraftPackage}
            >
              상품 추가
            </Button>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
            <div className="hidden sm:flex items-center gap-3 px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500">
              <div className="flex-1">상품명</div>
              <div className="w-28 shrink-0">이용 횟수</div>
              <div className="w-44 shrink-0">판매 금액</div>
              <div className="w-10 shrink-0 text-center">삭제</div>
            </div>

            <div className="divide-y divide-slate-100">
              {draftPassPackages.map((pkg, idx) => (
                <div
                  key={pkg.id || idx}
                  className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-3 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <span className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-1">
                      상품명
                    </span>
                    <input
                      type="text"
                      placeholder="예: 1:1 레슨 4회권"
                      value={pkg.name}
                      onChange={(e) =>
                        handleUpdateDraftPackage(pkg.id, { name: e.target.value })
                      }
                      className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 font-medium"
                    />
                  </div>
                  <div className="w-full sm:w-28 shrink-0">
                    <span className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-1">
                      이용 횟수
                    </span>
                    <div className="relative">
                      <input
                        type="number"
                        min={1}
                        value={pkg.sessions}
                        onChange={(e) =>
                          handleUpdateDraftPackage(pkg.id, {
                            sessions: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg pr-7 focus:outline-none focus:border-slate-900 font-bold"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 pointer-events-none">
                        회
                      </span>
                    </div>
                  </div>
                  <div className="w-full sm:w-44 shrink-0">
                    <span className="sm:hidden block text-[10px] font-semibold text-slate-500 mb-1">
                      판매 금액
                    </span>
                    <CurrencyInput
                      value={pkg.price}
                      onChange={(val) => handleUpdateDraftPackage(pkg.id, { price: val })}
                      className="text-xs"
                    />
                  </div>
                  <div className="sm:w-10 shrink-0 flex sm:justify-center justify-end">
                    <button
                      type="button"
                      onClick={() => handleDeleteDraftPackage(pkg.id)}
                      title="상품 삭제"
                      className="p-1.5 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </FormModal>

      {/* 모달 3: 수납 계좌 수정 */}
      <FormModal
        isOpen={activeModal === 'bank'}
        onClose={() => setActiveModal(null)}
        title="수납용 계좌번호 수정"
        description={`고객이 수강료를 이체할 은행 계좌 정보를 입력해 주세요. (${bankAccountPlaceholder})`}
        maxWidth="lg"
        dirty={isModalDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistSettings(
            { ...settings, bankAccount: formatBankAccount(draftBankInfo) },
            incomeCategories,
            expenseCategories,
            '수납 계좌 정보가 저장되었습니다.'
          )
        }
      >
        <div className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <FormField label="은행명">
                <input
                  type="text"
                  placeholder="예: 국민은행"
                  value={draftBankInfo.bankName}
                  onChange={(e) =>
                    setDraftBankInfo((prev) => ({ ...prev, bankName: e.target.value }))
                  }
                  className={`${FORM_CONTROL_CLASS} h-11`}
                />
              </FormField>
            </div>
            <div className="sm:col-span-5">
              <FormField label="계좌번호">
                <input
                  type="text"
                  placeholder="계좌번호 (- 포함)"
                  value={draftBankInfo.accountNumber}
                  onChange={(e) =>
                    setDraftBankInfo((prev) => ({ ...prev, accountNumber: e.target.value }))
                  }
                  className={`${FORM_CONTROL_CLASS} h-11 font-mono`}
                />
              </FormField>
            </div>
            <div className="sm:col-span-3">
              <FormField label="예금주 (선택)">
                <input
                  type="text"
                  placeholder="예금주"
                  value={draftBankInfo.accountHolder}
                  onChange={(e) =>
                    setDraftBankInfo((prev) => ({ ...prev, accountHolder: e.target.value }))
                  }
                  className={`${FORM_CONTROL_CLASS} h-11`}
                />
              </FormField>
            </div>
          </div>
        </div>
      </FormModal>

      {/* 모달 4: 학원 장부 카테고리 관리 */}
      <FormModal
        isOpen={activeModal === 'categories'}
        onClose={() => setActiveModal(null)}
        title="학원 장부 카테고리 관리 (수입 · 지출)"
        maxWidth="4xl"
        dirty={isModalDirty}
        isSubmitting={isSaving}
        submitLabel="저장"
        onSubmit={() =>
          persistSettings(
            settings,
            draftIncomeCats,
            draftExpenseCats,
            '학원 장부 카테고리가 저장되었습니다.'
          )
        }
      >
        <div className="p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CategoryEditorPanel
              title="수입 카테고리"
              description="학원 장부 수입 등록 시 사용할 분류"
              placeholder="새 수입 카테고리명 입력"
              categories={draftIncomeCats}
              draftLabel={newIncomeLabel}
              onDraftLabelChange={setNewIncomeLabel}
              onAdd={handleAddDraftIncomeCategory}
              onUpdate={(value, label) =>
                setDraftIncomeCats(
                  draftIncomeCats.map((c) => (c.value === value ? { ...c, label } : c))
                )
              }
              onRemove={handleRemoveDraftIncomeCategory}
              onReset={handleResetDraftIncomeCategories}
            />
            <CategoryEditorPanel
              title="지출 카테고리"
              description="운영비·임대료·강사료 등 지출 등록 시 분류"
              placeholder="새 지출 카테고리명 입력"
              categories={draftExpenseCats}
              draftLabel={newExpenseLabel}
              onDraftLabelChange={setNewExpenseLabel}
              onAdd={handleAddDraftExpenseCategory}
              onUpdate={(value, label) =>
                setDraftExpenseCats(
                  draftExpenseCats.map((c) => (c.value === value ? { ...c, label } : c))
                )
              }
              onRemove={handleRemoveDraftExpenseCategory}
              onReset={handleResetDraftExpenseCategories}
            />
          </div>
        </div>
      </FormModal>
    </div>
  );
};

export default BillingSettingsView;
