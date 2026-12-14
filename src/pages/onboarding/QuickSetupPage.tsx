import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from '@refinedev/react-hook-form';
import { StatusBadge } from '@/shared/components/ui';
import {
  Building2,
  CheckCircle2,
  Sparkles,
  Clock,
  Shield,
  X,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  HelpCircle,
  Settings2,
  ChevronDown,
  ChevronUp,
  Wrench,
} from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { useTenant } from '@/core/auth/context/TenantContext';
import { applyDomainErrorToForm } from '@/core/utils/formErrorAdapter';
import { createOrganizationWithPresetSeed } from '@/app/onboarding/organizationPresetSeed';
import {
  listIndustryPresets,
  listMoaVisiblePresets,
  getIndustryPreset,
  isPresetVisibleInMoa,
} from '@/app/presets/presetRegistry';
import {
  getQuestionsForIndustry,
  getStandardPresetsForIndustry,
  type PresetRoleConfig,
  type PresetRoomConfig,
  type PresetOperatingHoursConfig,
  type IndustryQuestionField,
} from '@/app/presets/presetQuestionEngine';
import {
  getRecommendedToolSetsForPreset,
  resolveToolSetActivation,
  type OperationToolSetId,
} from '@/core/presets/operationBundles';
import { QuickSetupAdvancedSettings } from './QuickSetupAdvancedSettings';
import { QuickSetupPresetCatalog } from './QuickSetupPresetCatalog';
import type { CapabilityId } from '@/capabilities/_shared/capabilityTypes';
import { shouldAskDepartmentSetup } from '@/core/organizations/departmentScope';
import { INDUSTRY_CARDS } from './quickSetupConstants';

interface QuickSetupFormData {
  name: string;
  industry: string;
  [key: string]: any;
}

export function normalizeRankOrders<T extends { rank_order: number }>(roles: readonly T[]): T[] {
  return roles.map((r, index) => ({
    ...r,
    rank_order: (index + 1) * 100,
  }));
}

export const QuickSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const { switchTenant } = useTenant();

  const [selectedIndustry, setSelectedIndustry] = useState<string>('');
  const [setupDepartments, setSetupDepartments] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);
  /** 생성은 성공했지만 이후 전환이 실패한 경우, 재시도 시 사업장을 또 만들지 않는다 (온보딩 멱등성) */
  const createdOrgIdRef = useRef<string | null>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // 40개 전체 업종 브라우저 상태
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchKeyword, setSearchKeyword] = useState('');

  const allPresets = useMemo(() => listMoaVisiblePresets(), []);

  const filteredPresets = useMemo(() => {
    return allPresets.filter((p) => {
      const matchCat =
        selectedCategory === 'all' ||
        p.category === selectedCategory ||
        (selectedCategory === 'other' &&
          !['education', 'fitness', 'beauty', 'wellness', 'studio', 'childcare', 'manufacturing'].includes(
            p.category
          ));

      const matchSearch =
        !searchKeyword.trim() ||
        p.name.toLowerCase().includes(searchKeyword.toLowerCase().trim()) ||
        p.description.toLowerCase().includes(searchKeyword.toLowerCase().trim()) ||
        p.id.toLowerCase().includes(searchKeyword.toLowerCase().trim());

      return matchCat && matchSearch;
    });
  }, [allPresets, selectedCategory, searchKeyword]);

  const activePreset = useMemo(() => {
    return getIndustryPreset(selectedIndustry);
  }, [selectedIndustry]);

  // Pre-fill 상태 관리
  const [roles, setRoles] = useState<PresetRoleConfig[]>([]);
  const [hasUserEditedRoles, setHasUserEditedRoles] = useState(false);
  const [rooms, setRooms] = useState<PresetRoomConfig[]>([]);
  const [lockerCount, setLockerCount] = useState<number>(50);
  const [operatingHours, setOperatingHours] = useState<PresetOperatingHoursConfig>({
    day_type: 'WEEKDAY',
    start_time: '13:00',
    end_time: '19:00',
    slot_minutes: 30,
  });

  const customerTerm = activePreset?.terms?.customer || '회원/고객';
  const instructorTerm = activePreset?.terms?.instructor || '담당자/직원';
  const spaceTerm =
    activePreset?.terms?.space ||
    activePreset?.resourceTypes?.[0]?.name ||
    '공간/시설';

  const needsLocker = useMemo(() => {
    return (
      activePreset?.facilities?.needsLocker ??
      (activePreset?.capabilities ?? []).includes('locker')
    );
  }, [activePreset]);

  const needsSpace = useMemo(() => {
    return (
      (activePreset?.capabilities ?? []).some((c) =>
        ['seat_room', 'booking', 'resources', 'space_turnaround', 'seat_timer_billing'].includes(c)
      ) ||
      Boolean(
        activePreset?.resourceTypes &&
        activePreset.resourceTypes.some((r) => r.type !== 'equipment')
      ) ||
      rooms.length > 0
    );
  }, [activePreset, rooms.length]);

  // 직급 / 룸 인라인 추가 상태
  const [addingRole, setAddingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [addingRoom, setAddingRoom] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomCapacity, setNewRoomCapacity] = useState(1);

  // 동적 질문 필드 목록
  const [dynamicQuestions, setDynamicQuestions] = useState<IndustryQuestionField[]>([]);

  // 맞춤 도구 세트 선택 상태
  const [selectedToolSetIds, setSelectedToolSetIds] = useState<OperationToolSetId[]>([]);

  // 세부 커스텀 (직급, 룸, 운영시간, 도구세트) 접힘/펼침 상태
  const [isAdvancedCustomOpen, setIsAdvancedCustomOpen] = useState(false);
  // [자유 커스텀 모드] 사장님이 직접 선택한 도구 목록
  const [customCapabilities, setCustomCapabilities] = useState<string[]>([
    'attendance',
    'booking',
    'passes',
    'billing_invoicing',
  ]);

  // Refine / React Hook Form
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<QuickSetupFormData>({
    defaultValues: {
      name: '',
      industry: '',
    },
  });

  // 업종 선택 시 추천값 자동 주입 (Pre-fill)
  const applyIndustryDefaults = (industry: string) => {
    if (industry !== 'custom' && !isPresetVisibleInMoa(industry)) {
      setGeneralError('해당 프리셋은 moa 앱에서 선택할 수 없습니다.');
      return;
    }
    setSelectedIndustry(industry);
    setValue('industry', industry);
    setGeneralError(null);

    const defaults = getStandardPresetsForIndustry(industry);
    setRoles(normalizeRankOrders(defaults.roles));
    setHasUserEditedRoles(false);
    setRooms(defaults.rooms ? [...defaults.rooms] : []);
    if (defaults.locker_count !== undefined) {
      setLockerCount(defaults.locker_count);
    }
    setOperatingHours({ ...defaults.operating_hours });

    const questions = getQuestionsForIndustry(industry);
    setDynamicQuestions(questions);

    // 업종별 추천 맞춤 도구 세트 자동 체크
    const recommendedSets = getRecommendedToolSetsForPreset(industry);
    setSelectedToolSetIds(recommendedSets);

    // 질문 기본값도 폼에 주입
    for (const q of questions) {
      setValue(q.id, q.defaultValue);
    }
  };

  const handleToggleToolSetOption = (setId: OperationToolSetId) => {
    setSelectedToolSetIds((prev) =>
      prev.includes(setId) ? prev.filter((id) => id !== setId) : [...prev, setId]
    );
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const initialPreset = params.get('industry') || params.get('preset');
    if (initialPreset) {
      applyIndustryDefaults(initialPreset);
    }
  }, []);

  // 직급 조작
  const handleRemoveRole = (index: number) => {
    setHasUserEditedRoles(true);
    setRoles((prev) => normalizeRankOrders(prev.filter((_, i) => i !== index)));
  };

  const handleMoveRole = (index: number, direction: 'up' | 'down') => {
    setHasUserEditedRoles(true);
    setRoles((prev) => {
      const targetIdx = direction === 'up' ? index - 1 : index + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return normalizeRankOrders(next);
    });
  };

  const handleAddRole = () => {
    const roleName = newRoleName.trim();
    if (!roleName) return;
    if (roles.some((r) => r.name.toLowerCase() === roleName.toLowerCase())) {
      setGeneralError('이미 등록된 직급명입니다.');
      return;
    }
    setHasUserEditedRoles(true);
    setRoles((prev) =>
      normalizeRankOrders([
        ...prev,
        {
          name: roleName,
          rank_order: (prev.length + 1) * 100,
          permissions: ['attendance:checkin'],
        },
      ])
    );
    setNewRoleName('');
    setAddingRole(false);
    setGeneralError(null);
  };

  // 룸 조작
  const handleRemoveRoom = (index: number) => {
    setRooms((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddRoom = () => {
    const roomName = newRoomName.trim();
    if (!roomName) return;
    if (rooms.some((r) => r.name.toLowerCase() === roomName.toLowerCase())) {
      setGeneralError('이미 등록된 공간/룸 이름입니다.');
      return;
    }
    setRooms((prev) => [
      ...prev,
      {
        name: roomName,
        capacity: newRoomCapacity || 1,
      },
    ]);
    setNewRoomName('');
    setNewRoomCapacity(1);
    setAddingRoom(false);
    setGeneralError(null);
  };

  // 1회 원자적 DB 생성 RPC 호출
  const onSubmit = async (data: QuickSetupFormData) => {
    const trimmedName = data.name?.trim() || '';
    if (!selectedIndustry) {
      setGeneralError('사업장 업종을 선택해 주세요.');
      return;
    }
    if (!trimmedName || trimmedName.length < 2) {
      setError('name', { message: '사업장 상호명을 공백 제외 2자 이상 입력해 주세요.' });
      return;
    }

    if (roles.length === 0) {
      setGeneralError('사업장 운영을 위해 최소 1개 이상의 직급(예: 대표, 원장, 사장 등)이 필요합니다.');
      return;
    }

    if (
      selectedIndustry !== 'custom' &&
      !isPresetVisibleInMoa(selectedIndustry)
    ) {
      setGeneralError('해당 프리셋은 moa 앱에서 선택할 수 없습니다.');
      return;
    }

    setSubmitting(true);
    setGeneralError(null);

    try {
      if (!isSupabaseConfigured()) {
        throw new Error('데이터베이스 서비스에 연결할 수 없습니다. 네트워크 연결 또는 환경 설정을 확인해 주세요.');
      }

      // 선택된 맞춤 세트로부터 필요한 추가 Capability 자동 계산
      const presetCaps = (activePreset?.capabilities ?? []) as CapabilityId[];
      const activationResult = resolveToolSetActivation(selectedToolSetIds, presetCaps);
      const additionalCaps = activationResult.nextCapabilities.filter(
        (id) => !presetCaps.includes(id as CapabilityId)
      );

      const activeCapabilitiesPayload =
        selectedIndustry === 'custom'
          ? Array.from(new Set([...customCapabilities, ...additionalCaps]))
          : additionalCaps;

      const existingOrgId = createdOrgIdRef.current;
      const seeded = existingOrgId
        ? { organizationId: existingOrgId }
        : await createOrganizationWithPresetSeed({
            orgName: trimmedName,
            industry: selectedIndustry,
            formValues: {
              ...data,
              name: trimmedName,
              roles,
              rooms: needsSpace ? rooms : rooms.length > 0 ? rooms : undefined,
              locker_count: needsLocker ? lockerCount : undefined,
              operating_hours: operatingHours,
              active_capabilities: activeCapabilitiesPayload,
              turnaround_buffer_minutes:
                Number((data as { turnaround_buffer_minutes?: number }).turnaround_buffer_minutes) ||
                activePreset?.facilities?.turnaroundBufferMinutes ||
                15,
            },
            settingsExtras: {
              org_chart_enabled:
                activePreset?.defaultSettings?.org_chart_enabled === true ||
                (shouldAskDepartmentSetup(selectedIndustry, activePreset?.category) &&
                  setupDepartments.length > 0),
              setup_departments: shouldAskDepartmentSetup(selectedIndustry, activePreset?.category)
                ? setupDepartments
                : [],
            },
          });

      createdOrgIdRef.current = seeded.organizationId;

      // 테넌트 즉시 전환 및 워크스페이스 이동
      await switchTenant(seeded.organizationId);
      navigate('/workspace');
    } catch (err: unknown) {
      const applied = applyDomainErrorToForm(err, setError, 'name');
      if (!applied) {
        setGeneralError(
          err instanceof Error ? err.message : '사업장 생성 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8 animate-fade-in">
        {/* 상단 타이틀 */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">
            <Sparkles className="w-3.5 h-3.5" />
            <span>10초 만에 끝나는 원자적 셋업</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            신규 사업장 맞춤 온보딩
          </h1>
          <p className="text-sm text-slate-500 max-w-xl mx-auto">
            업종만 선택하면 최적화된 직급, 룸/락커 공간, 운영 시간표가 자동 채워집니다.
            모든 설정은 언제든 수정 가능합니다.
          </p>
        </div>

        {generalError && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-start space-x-3 text-rose-700 text-sm font-medium">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{generalError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
          {/* Step 1: 기본 사업장 정보 & 업종 선택 */}
          <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200/80 shadow-xs space-y-6">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                사업장 (상호명) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  {...register('name', {
                    required: '사업장 상호명을 입력해주세요.',
                    validate: (v) =>
                      v.trim().length >= 2 || '상호명은 공백을 제외하고 2자 이상 입력해 주세요.',
                  })}
                  placeholder="예: 모아 피아노 스튜디오, 청담 사우나, 바른 필라테스"
                  className="w-full h-12 px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900 focus:border-transparent transition"
                />
              </div>
              {errors.name && (
                <p className="mt-1.5 text-xs text-rose-600 font-semibold">
                  {errors.name.message as string}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                업종 선택 (추천 프리셋)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {INDUSTRY_CARDS.map((card) => {
                  const isSelected = selectedIndustry === card.id;
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => applyIndustryDefaults(card.id)}
                      className={`relative p-5 text-left rounded-2xl border-2 transition-all flex flex-col justify-between ${
                        isSelected
                          ? 'border-slate-900 bg-slate-50/40 shadow-sm'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                            isSelected
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                            isSelected
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {card.badge}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-slate-900 mb-1">
                          {card.title}
                        </h3>
                        <p className="text-xs text-slate-500 leading-relaxed">
                          {card.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <QuickSetupPresetCatalog
                allPresetsCount={allPresets.length}
                filteredPresets={filteredPresets}
                selectedIndustry={selectedIndustry}
                activePreset={activePreset}
                isCatalogOpen={isCatalogOpen}
                setIsCatalogOpen={setIsCatalogOpen}
                searchKeyword={searchKeyword}
                setSearchKeyword={setSearchKeyword}
                selectedCategory={selectedCategory}
                setSelectedCategory={setSelectedCategory}
                setupDepartments={setupDepartments}
                setSetupDepartments={setSetupDepartments}
                customCapabilities={customCapabilities}
                setCustomCapabilities={setCustomCapabilities}
                onSelectIndustry={applyIndustryDefaults}
              />

            </div>
          </div>

          {/* Step 2: 완료 & 검토 (2단계 점진적 정보 공개 위자드) */}
          <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200/80 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-lg border border-emerald-100 shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
                      {activePreset ? `${activePreset.name} 추천 설정 준비 완료` : '맞춤 매장 설정 준비 완료'}
                    </h2>
                    <StatusBadge status="success" size="sm">
                      10초 셋업
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    업종 표준 직급, 공간, 운영시간 및 추천 [매장 도구]가 자동으로 최적 세팅되었습니다.
                  </p>
                </div>
              </div>
            </div>

            {/* 빠른 검토 요약 카드 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Shield className="w-3.5 h-3.5 text-slate-800" />
                  <span>직급 ({roles.length}개)</span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {roles.map((r) => r.name).join(', ') || '기본 직급'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Building2 className="w-3.5 h-3.5 text-slate-800" />
                  <span>{needsLocker && !needsSpace ? '사물함' : spaceTerm}</span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {needsLocker && !needsSpace
                    ? `락커 ${lockerCount}개`
                    : rooms.length > 0
                    ? `${rooms.map((r) => r.name).slice(0, 3).join(', ')}${rooms.length > 3 ? ' 외' : ''}`
                    : needsLocker
                    ? `락커 ${lockerCount}개`
                    : '기본 설정 적용'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-slate-800" />
                  <span>운영 시간</span>
                </div>
                <p className="text-xs text-slate-500">
                  {operatingHours.start_time} ~ {operatingHours.end_time} ({operatingHours.slot_minutes}분 단위)
                </p>
              </div>
            </div>

            {/* 메인 원클릭 시작 버튼 */}
            <div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base shadow-lg shadow-indigo-100 flex items-center justify-center space-x-2 transition disabled:opacity-50 min-h-[44px]"
              >
                {submitting ? (
                  <>
                    <RefreshCw className="w-5 h-5 animate-spin" />
                    <span>맞춤 매장 및 리소스 생성 중...</span>
                  </>
                ) : (
                  <>
                    <span>이 추천 설정으로 바로 시작하기 (10초 완료)</span>
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
              <p className="text-center text-xs text-slate-400 mt-2.5">
                단 1회의 원자적 트랜잭션으로 사업장, 소유자 권한, 직급, 룸/락커, 운영시간이 구축됩니다.
              </p>
            </div>

            {/* 세부 커스텀 아코디언 토글 */}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAdvancedCustomOpen(!isAdvancedCustomOpen)}
                className="w-full flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 transition text-xs sm:text-sm font-semibold text-slate-700"
              >
                <div className="flex items-center gap-2">
                  <Settings2 className="w-4 h-4 text-slate-800" />
                  <span>매장 세부 설정 직접 조정하기 (직급·공간·운영시간·도구)</span>
                </div>
                {isAdvancedCustomOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                )}
              </button>
            </div>

            {/* 아코디언 접힘/펼침 세부 설정 영역 */}
            {isAdvancedCustomOpen && (
              <QuickSetupAdvancedSettings
                selectedIndustry={selectedIndustry}
                selectedToolSetIds={selectedToolSetIds}
                onToggleToolSetOption={handleToggleToolSetOption}
                roles={roles}
                addingRole={addingRole}
                setAddingRole={setAddingRole}
                newRoleName={newRoleName}
                setNewRoleName={setNewRoleName}
                onAddRole={handleAddRole}
                onMoveRole={handleMoveRole}
                onRemoveRole={handleRemoveRole}
                needsSpace={needsSpace}
                spaceTerm={spaceTerm}
                rooms={rooms}
                addingRoom={addingRoom}
                setAddingRoom={setAddingRoom}
                newRoomName={newRoomName}
                setNewRoomName={setNewRoomName}
                newRoomCapacity={newRoomCapacity}
                setNewRoomCapacity={setNewRoomCapacity}
                onAddRoom={handleAddRoom}
                onRemoveRoom={handleRemoveRoom}
                needsLocker={needsLocker}
                lockerCount={lockerCount}
                setLockerCount={setLockerCount}
                operatingHours={operatingHours}
                setOperatingHours={setOperatingHours}
                dynamicQuestions={dynamicQuestions}
                register={register}
              />
            )}
          </div>

          {/* Step 3: 제출 버튼 */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-14 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base shadow-lg shadow-indigo-100 flex items-center justify-center space-x-2 transition disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>원자적 사업장 및 리소스 생성 중...</span>
                </>
              ) : (
                <>
                  <span>이 설정으로 10초 만에 시작하기</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
            <p className="text-center text-xs text-slate-400 mt-3">
              단 1회의 원자적 트랜잭션으로 사업장, 소유자 권한, 직급, 룸/락커, 운영시간이 구축됩니다.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};
