import { showToast } from '@/shared/feedback/uiFeedback';
import { Button } from '@/shared/components/ui/Button';
import { EmptyState } from '@/shared/components/ui/EmptyState';
import { Input } from '@/shared/components/ui/Input';
import { StandardDataTable } from '@/shared/components/ui/StandardDataTable';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { formatCurrency, formatNumberWithCommas } from '@/utils/formatters';
import React, { useCallback, useEffect, useState } from 'react';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { PageListSkeleton } from '@/shared/components/ui';
import {
  addFamilyGroupMemberRecord,
  createFamilyGroupRecord,
  fetchMembershipReferralData,
  markReferralRewardGranted,
  updateFamilyGroupCreditBalance,
} from '../services/membershipReferralService';
import {
  FamilyGroup,
  FamilyMember,
  ReferralRecord,
  calculateFamilyBilling,
  bindMemberToFamilyGroup,
  depositSharedFamilyCredit,
  deductSharedFamilyCredit,
  grantReferralReward,
} from '../domain/membershipReferralTreeEngine';

export const MembershipReferralTreeView: React.FC = () => {
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id ?? null;

  const [familyGroups, setFamilyGroups] = useState<FamilyGroup[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'families' | 'referrals'>('families');
  const [selectedGroup, setSelectedGroup] = useState<FamilyGroup | null>(null);
  const [creditInput, setCreditInput] = useState<number>(50000);

  // 신규 가족 그룹 / 구성원 폼
  const [newFamilyName, setNewFamilyName] = useState('');
  const [newRepName, setNewRepName] = useState('');
  const [newChildName, setNewChildName] = useState('');
  const [newChildTuition, setNewChildTuition] = useState(150000);

  const loadData = useCallback(async () => {
    if (!orgId) {
      setFamilyGroups([]);
      setReferrals([]);
      return;
    }
    setLoading(true);
    try {
      const { groups: mappedGroups, referrals: mappedReferrals } = await fetchMembershipReferralData(orgId);
      setFamilyGroups(mappedGroups);
      setReferrals(mappedReferrals);
      setSelectedGroup((prev) =>
        prev ? mappedGroups.find((g) => g.groupId === prev.groupId) ?? mappedGroups[0] ?? null : mappedGroups[0] ?? null
      );
    } catch (err) {
      console.error('[MembershipReferralTreeView] loadData failed:', err);
      showToast('가족 그룹 정보를 불러오지 못했습니다.', 'error');
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const updateGroupInState = (updated: FamilyGroup) => {
    setFamilyGroups((prev) => prev.map((g) => (g.groupId === updated.groupId ? updated : g)));
    if (selectedGroup && selectedGroup.groupId === updated.groupId) {
      setSelectedGroup(updated);
    }
  };

  const handleCreateGroup = async () => {
    if (!orgId || !newFamilyName.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const created = await createFamilyGroupRecord(orgId, newFamilyName.trim(), newRepName.trim() || '보호자');
      setFamilyGroups((prev) => [created, ...prev]);
      setSelectedGroup(created);
      setNewFamilyName('');
      setNewRepName('');
      showToast('패밀리 그룹이 등록되었습니다.', 'success');
    } catch {
      showToast('패밀리 그룹 등록에 실패했습니다.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDepositCredit = async (group: FamilyGroup) => {
    if (!orgId || creditInput <= 0 || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const updated = depositSharedFamilyCredit(group, creditInput);
      await updateFamilyGroupCreditBalance(orgId, group.groupId, updated.sharedCreditBalance);
      updateGroupInState(updated);
      showToast('가족 공용 크레딧이 충전되었습니다.', 'success');
    } catch {
      showToast('크레딧 충전에 실패했습니다.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeductCredit = async (group: FamilyGroup) => {
    if (!orgId || creditInput <= 0 || isSubmitting) return;
    const res = deductSharedFamilyCredit(group, creditInput);
    if (!res.success) {
      showToast('가족 공용 크레딧 잔액이 부족합니다.', 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await updateFamilyGroupCreditBalance(orgId, group.groupId, res.updatedGroup.sharedCreditBalance);
      updateGroupInState(res.updatedGroup);
      showToast('가족 공용 크레딧이 차감되었습니다.', 'success');
    } catch {
      showToast('크레딧 차감에 실패했습니다.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMember = async (group: FamilyGroup) => {
    if (!orgId || !newChildName.trim() || isSubmitting) return;
    setIsSubmitting(true);
    const customerId = `member-${crypto.randomUUID()}`;
    try {
      await addFamilyGroupMemberRecord({
        orgId,
        groupId: group.groupId,
        customerId,
        memberName: newChildName.trim(),
        monthlyTuition: Math.max(0, Number(newChildTuition) || 0),
      });
      const newMember: FamilyMember = {
        memberId: customerId,
        name: newChildName.trim(),
        relationship: 'child',
        enrolledCoursesCount: 1,
        monthlyTuition: Math.max(0, Number(newChildTuition) || 0),
      };
      const updated = bindMemberToFamilyGroup(group, newMember);
      updateGroupInState(updated);
      setNewChildName('');
      showToast('구성원이 추가되었습니다.', 'success');
    } catch {
      showToast('구성원 추가에 실패했습니다.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReward = async (ref: ReferralRecord) => {
    if (!orgId || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await markReferralRewardGranted(orgId, ref.referralId);
      const updatedRef = grantReferralReward(ref);
      setReferrals((prev) => prev.map((r) => (r.referralId === ref.referralId ? updatedRef : r)));
      showToast('추천 리워드가 지급 처리되었습니다.', 'success');
    } catch {
      showToast('리워드 지급 처리에 실패했습니다.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // 통계 계산
  const totalFamilies = familyGroups.length;
  const totalChildren = familyGroups.reduce((acc, g) => acc + g.members.length, 0);
  const totalSharedCredit = familyGroups.reduce((acc, g) => acc + g.sharedCreditBalance, 0);
  const pendingRewards = referrals.filter(r => r.status === 'pending').length;

  const currentBilling = selectedGroup ? calculateFamilyBilling(selectedGroup, 10, true) : null;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 text-slate-800">
      {/* 헤더 */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            👨‍👩‍👧‍👦 형제·패밀리 연동 & 추천인 리워드
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            형제/자매 자동 결합 할인, 가족 공용 충전 크레딧 지갑 및 지인 소개 보너스를 실시간 통합 관리합니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={activeTab === 'families' ? 'primary' : 'outline'}
            size="md"
            onClick={() => setActiveTab('families')}
          >
            패밀리 그룹 & 결합할인 ({totalFamilies})
          </Button>
          <Button
            variant={activeTab === 'referrals' ? 'primary' : 'outline'}
            size="md"
            onClick={() => setActiveTab('referrals')}
            className="flex items-center gap-1.5"
          >
            지인 추천 리워드 ({referrals.length})
            {pendingRewards > 0 && (
              <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full font-bold tabular-nums">
                {pendingRewards}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* 상단 통계 카드 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">등록 패밀리 그룹</div>
          <div className="text-2xl font-bold text-slate-900 mt-1.5 tabular-nums font-mono">{totalFamilies} 가구</div>
          <div className="text-xs text-emerald-600 mt-1 tabular-nums font-mono">총 {totalChildren}명 회원 묶음 관리</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">형제 자동 결합 할인</div>
          <div className="text-2xl font-bold text-blue-600 mt-1.5">2인 10% / 3인 15%</div>
          <div className="text-xs text-slate-400 mt-1">매월 청구 시 자동 차감</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">가족 공용 크레딧 예치 잔액</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1.5 tabular-nums font-mono">
            {formatNumberWithCommas(totalSharedCredit)} 원
          </div>
          <div className="text-xs text-slate-400 mt-1">자녀 누구나 현장 차감 사용</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">추천인 보너스 승인 대기</div>
          <div className={`text-2xl font-bold mt-1.5 tabular-nums font-mono ${pendingRewards > 0 ? 'text-red-600' : 'text-slate-900'}`}>
            {pendingRewards} 건
          </div>
          <div className="text-xs text-slate-400 mt-1">1인 소개 시 30,000 크레딧</div>
        </div>
      </div>

      {activeTab === 'families' ? (
        familyGroups.length === 0 ? (
          <EmptyState
            title="등록된 패밀리 그룹이 없습니다."
            description="가족 구성원을 바인딩하여 패밀리 결합 할인 및 공용 크레딧을 연동하세요."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 좌측: 패밀리 목록 */}
            <div className="space-y-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
                📋 패밀리 그룹 목록
              </h3>
            <div className="flex flex-col gap-3">
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-col sm:flex-row gap-2">
                <Input
                  type="text"
                  inputSize="sm"
                  placeholder="새 가족 그룹명 (예: 김철수 가족)"
                  value={newFamilyName}
                  onChange={(e) => setNewFamilyName(e.target.value)}
                  className="flex-1"
                />
                <Input
                  type="text"
                  inputSize="sm"
                  placeholder="대표 학부모명"
                  value={newRepName}
                  onChange={(e) => setNewRepName(e.target.value)}
                  className="w-full sm:w-32"
                />
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isSubmitting || !newFamilyName.trim()}
                  onClick={() => void handleCreateGroup()}
                  className="shrink-0"
                >
                  + 그룹 추가
                </Button>
              </div>
              {loading ? <PageListSkeleton rows={3} message="가족 그룹 로딩" /> : null}
              {!loading && familyGroups.length === 0 ? (
                <EmptyState title="등록된 패밀리 그룹이 없습니다" description="위 입력란에서 첫 가족 그룹을 등록해 보세요." />
              ) : null}
              {familyGroups.map(group => {
                const isSelected = selectedGroup?.groupId === group.groupId;
                const discountRate = group.members.length >= 3 ? 15 : group.members.length === 2 ? 10 : 0;
                return (
                  <div
                    key={group.groupId}
                    onClick={() => setSelectedGroup(group)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer shadow-2xs ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold text-sm sm:text-base text-slate-900">{group.familyName}</span>
                      <span className={`text-xs px-2.5 py-0.5 rounded-full font-semibold ${
                        discountRate > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {discountRate > 0 ? `형제 할인 ${discountRate}%` : '단일 수강'}
                      </span>
                    </div>

                    <div className="text-xs sm:text-sm text-slate-600 mb-1.5">
                      👤 학부모 대표: <strong>{group.representativeName}</strong>
                    </div>

                    <div className="text-xs text-slate-500 mb-2.5">
                      자녀 목록: {group.members.map(m => m.name).join(', ')}
                    </div>

                    <div className="flex justify-between text-xs sm:text-sm border-t border-dashed border-slate-200 pt-2">
                      <span className="text-slate-500">가족 공용 크레딧:</span>
                      <span className="font-bold text-emerald-600 tabular-nums font-mono">
                        {formatNumberWithCommas(group.sharedCreditBalance)} 원
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 우측: 선택된 패밀리 상세 & 실시간 결합 청구 계산기 */}
          {selectedGroup && currentBilling && (
            <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
              <div className="border-b border-slate-200 pb-3">
                <span className="text-xs font-semibold text-blue-600">상세 설정 & 정산 시뮬레이터</span>
                <h3 className="text-lg font-bold text-slate-900 mt-1">
                  {selectedGroup.familyName}
                </h3>
              </div>

              {/* 자녀 목록 및 과목 */}
              <div className="space-y-3">
                <div className="text-sm font-semibold text-slate-700">
                  구성원 수강 명세
                </div>
                <div className="flex flex-col gap-2">
                  {selectedGroup.members.map((m, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center p-3 bg-slate-50 rounded-lg text-xs sm:text-sm border border-slate-100"
                    >
                      <div>
                        <strong className="text-slate-900">{m.name}</strong> ({m.enrolledCoursesCount}개 강좌)
                      </div>
                      <div className="font-semibold text-slate-900 tabular-nums font-mono">
                        {formatCurrency(m.monthlyTuition)}/월
                      </div>
                    </div>
                  ))}
                </div>

                {/* 신규 형제/자매 추가 폼 */}
                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Input
                    type="text"
                    inputSize="sm"
                    placeholder="신규 형제/자매 이름"
                    value={newChildName}
                    onChange={e => setNewChildName(e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    inputSize="sm"
                    placeholder="수강료"
                    value={newChildTuition}
                    onChange={e => setNewChildTuition(Number(e.target.value))}
                    className="w-full sm:w-28 font-mono tabular-nums"
                  />
                  <Button
                    variant="primary"
                    size="md"
                    onClick={() => handleAddMember(selectedGroup)}
                    className="shrink-0"
                  >
                    + 가족 바인딩
                  </Button>
                </div>
              </div>

              {/* 가족 공용 크레딧 충전/차감 */}
              <div className="bg-emerald-50/60 p-4 rounded-xl border border-emerald-200 space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-xs sm:text-sm font-semibold text-emerald-900">💳 가족 공용 선불 크레딧</span>
                  <span className="text-base sm:text-lg font-bold text-emerald-700 tabular-nums font-mono">
                    {formatNumberWithCommas(selectedGroup.sharedCreditBalance)} 원
                  </span>
                </div>
                <div className="flex gap-2 items-center">
                  <Input
                    type="number"
                    inputSize="sm"
                    step={10000}
                    value={creditInput}
                    onChange={e => setCreditInput(Number(e.target.value))}
                    className="w-32 font-mono tabular-nums"
                  />
                  <Button
                    variant="success"
                    size="sm"
                    onClick={() => handleDepositCredit(selectedGroup)}
                  >
                    충전(+)
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDeductCredit(selectedGroup)}
                  >
                    현장차감(-)
                  </Button>
                </div>
              </div>

              {/* 형제 결합 청구 시뮬레이션 결과 */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs sm:text-sm">
                <div className="font-bold text-slate-900 mb-2">
                  💰 당월 수강료 결합 정산 명세서
                </div>

                <div className="flex justify-between text-slate-600">
                  <span>정상 수강료 합계:</span>
                  <span className="text-slate-900 tabular-nums font-mono">{formatNumberWithCommas(currentBilling.totalOriginalTuition)} 원</span>
                </div>

                <div className="flex justify-between text-red-600 font-medium">
                  <span>형제 결합 감면 ({currentBilling.discountRatePercent}%):</span>
                  <span className="tabular-nums font-mono">-{formatNumberWithCommas(currentBilling.discountAmount)} 원</span>
                </div>

                <div className="flex justify-between text-emerald-600 font-medium">
                  <span>가족 공용 크레딧 자동 상계:</span>
                  <span className="tabular-nums font-mono">-{formatNumberWithCommas(currentBilling.coveredBySharedCredit)} 원</span>
                </div>

                <div className="flex justify-between font-bold text-base sm:text-lg border-t border-slate-200 pt-2.5 mt-2 text-slate-900">
                  <span>최종 실납부 청구액:</span>
                  <span className="text-blue-600 tabular-nums font-mono">{formatNumberWithCommas(currentBilling.finalOutOfPocketAmount)} 원</span>
                </div>
              </div>
            </div>
          )}
          </div>
        )
      ) : referrals.length === 0 ? (
        <EmptyState
          title="추천인 등록 내역이 없습니다."
          description="신규 지인 소개 및 추천인 보너스 내역이 여기에 표시됩니다."
        />
      ) : (
        /* 지인 추천인 리워드 관리 탭 */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs p-5">
          <h3 className="text-base font-bold text-slate-900 mb-4">
            🎁 지인 추천 리워드 승인 내역
          </h3>
          <StandardDataTable
            data={referrals}
            keyExtractor={(ref) => ref.referralId}
            columns={[
              {
                key: 'registeredDate',
                header: '등록 일자',
                render: (ref) => <span className="text-slate-500 tabular-nums">{ref.registeredDate}</span>,
              },
              {
                key: 'referrerName',
                header: '추천인 (기존 회원)',
                render: (ref) => <span className="font-semibold text-slate-900">{ref.referrerName}</span>,
              },
              {
                key: 'refereeName',
                header: '피추천인 (신규 회원)',
                render: (ref) => <span className="text-slate-700">{ref.refereeName}</span>,
              },
              {
                key: 'rewardValue',
                header: '리워드 혜택',
                render: (ref) => (
                  <span className="text-emerald-600 font-semibold tabular-nums font-mono">
                    {formatNumberWithCommas(ref.rewardValue)} 크레딧
                  </span>
                ),
              },
              {
                key: 'status',
                header: '지급 상태',
                render: (ref) => (
                  <StatusBadge status={ref.status === 'rewarded' ? 'success' : 'warning'} size="sm">
                    {ref.status === 'rewarded' ? '지급 완료' : '승인 대기'}
                  </StatusBadge>
                ),
              },
              {
                key: 'actions',
                header: '조치',
                render: (ref) =>
                  ref.status === 'pending' ? (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => handleReward(ref)}
                    >
                      보너스 즉시 지급
                    </Button>
                  ) : (
                    <span className="text-slate-400 text-xs">처리 완료</span>
                  ),
              },
            ]}
          />
        </div>
      )}
    </div>
  );
};
