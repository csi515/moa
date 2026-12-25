import { Modal } from '@/shared/components/ui/Modal';
import { Button } from '@/shared/components/ui';
import { renderCombinedPaymentModal } from '@/shared/billing/combinedPaymentPort';

import React, { useMemo, useState, useEffect } from 'react';
import type { Student } from '@/types/customer';
import { renderGuardianInvite } from '@/core/staff/staffUi';
import { X, Edit, UserMinus, UserCheck, CreditCard, Award, Save } from 'lucide-react';
import { StudentGrowthReportModal } from './report/StudentGrowthReportModal';
import { StudentDetailInfoTab } from './detail/StudentDetailInfoTab';
import { StudentDetailInfoEditPanel } from './detail/StudentDetailInfoEditPanel';
import { StudentDetailClassesTab } from './detail/StudentDetailClassesTab';
import { StudentDetailAttendanceTab } from './detail/StudentDetailAttendanceTab';
import { StudentDetailTuitionTab } from './detail/StudentDetailTuitionTab';
import { StudentDetailConsultationsTab } from './detail/StudentDetailConsultationsTab';
import { StudentDetailMemoTab } from './detail/StudentDetailMemoTab';
import { useStudentDetailModal } from './useStudentDetailModal';
import type { DetailTab } from './detail/types';
import { getStudentDetailExtension } from './detail/studentDetailExtensions';
import { useStaffGrants } from '@/hooks';
import { usePermissions } from '@/core/auth/usePermissions';
import { useModuleLabels } from '@/core/labels';
import { getResolvedPreset } from '@/core/presets/presetResolver';
import { getTuitionSummaryText } from './detail/student360Helpers';
import { yearMonthLocal } from '@/shared/utils/localDate';
import { updateStudentWithParent } from '@/core/students';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { openConfirmDialog, showToast } from '@/shared/feedback/uiFeedback';


export type { DetailTab } from './detail/types';

interface StudentDetailModalProps {
  student: Student | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (student: Student) => void;
  initialTab?: DetailTab;
  onInitialTabApplied?: () => void;
}

export const StudentDetailModal: React.FC<StudentDetailModalProps> = (props) => {
  if (!props.isOpen || !props.student) return null;
  return <StudentDetailModalContent {...props} student={props.student} />;
};

const StudentDetailModalContent: React.FC<
  Omit<StudentDetailModalProps, 'student'> & { student: Student }
> = ({
  student,
  isOpen,
  onClose,
  onEdit,
  initialTab,
  onInitialTabApplied,
}) => {
  const modal = useStudentDetailModal({
    student,
    isOpen,
    initialTab,
    onInitialTabApplied,
    onClose,
    onEdit,
  });
  const { allow } = useStaffGrants();
  const { isOwner } = usePermissions();
  const labels = useModuleLabels();
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const detailExtension = getStudentDetailExtension(modal.industryPlugin.id);
  const customerLabel = labels.customer.singular;
  const canCall = allow('guardianPhone');
  const canEdit = allow('editStudent');
  const canWithdraw = allow('withdrawStudent');
  // 수납·즉시 수납은 사업주 전용 (강사 grants.tuition 미사용)
  const canTuition = isOwner;
  const [quickPayInvoice, setQuickPayInvoice] = useState<{ id: string; yearMonth: string } | null>(null);
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [isEditDirty, setIsEditDirty] = useState(false);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);
  const org = useOptionalOrganization();
  const organizationId = org?.currentOrganization?.id || 'local-org';

  useEffect(() => {
    if (!isOpen) {
      setIsEditingInfo(false);
      setIsEditDirty(false);
    }
  }, [isOpen, student.id]);

  const handleEnterEditMode = () => {
    modal.setCurrentTab('info');
    setIsEditingInfo(true);
  };

  const handleTabChange = (nextTab: DetailTab) => {
    if (isEditingInfo && modal.currentTab === 'info' && nextTab !== 'info' && isEditDirty) {
      openConfirmDialog({
        title: '수정 취소 확인',
        message: '수정 중인 정보가 저장되지 않았습니다. 다른 탭으로 이동하시겠습니까?',
        confirmText: '이동',
        cancelText: '계속 수정',
        isDestructive: true,
        onConfirm: () => {
          setIsEditingInfo(false);
          setIsEditDirty(false);
          modal.setCurrentTab(nextTab);
        },
      });
      return;
    }
    if (nextTab !== 'info') {
      setIsEditingInfo(false);
    }
    modal.setCurrentTab(nextTab);
  };

  const handleSaveClasses = async (classIds: string[]) => {
    await updateStudentWithParent(
      { ...student, classIds },
      { organizationId }
    );
    showToast(`${student.name} ${customerLabel}의 수업 배정이 저장되었습니다.`, 'success');
    modal.triggerRefresh();
  };

  const visibleTabs = useMemo(
    () =>
      modal.tabConfig.filter(
        (tab) =>
          tab.id !== 'attendance' &&
          (tab.id !== 'tuition' || canTuition)
      ),
    [modal.tabConfig, canTuition],
  );

  const preset = modal.industryPlugin?.id ? getResolvedPreset(modal.industryPlugin.id) : null;
  const caps = new Set(preset?.capabilities || []);
  const lessonTerm = preset?.terms?.lesson || (caps.has('booking') ? '예약' : '수업');
  const instructorTerm = preset?.terms?.instructor || '담당';

  const tuitionStatus = useMemo(
    () =>
      getTuitionSummaryText(
        modal.billingSummary as unknown as Parameters<typeof getTuitionSummaryText>[0]
      ),
    [modal.billingSummary]
  );

  const handleQuickTuition = (e: React.MouseEvent) => {
    e.stopPropagation();
    modal.setCurrentTab('tuition');
    if (modal.allInvoices.length > 0) {
      const unpaidInv = modal.allInvoices.find((inv) => inv.unpaidAmount > 0) || modal.allInvoices[0];
      if (unpaidInv) {
        setQuickPayInvoice(unpaidInv);
      }
    }
  };

  // 선언적 ESC 키 모달 닫기 지원
  const showInfoEditFooter = isEditingInfo && modal.currentTab === 'info';
  const editFooter = showInfoEditFooter ? (
    <div className="flex items-center justify-end gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => {
          if (isEditDirty) {
            openConfirmDialog({
              title: '수정 취소 확인',
              message: '작성 중인 변경사항이 저장되지 않았습니다. 수정을 취소하시겠습니까?',
              confirmText: '취소하기',
              cancelText: '계속 수정',
              isDestructive: true,
              onConfirm: () => {
                setIsEditingInfo(false);
                setIsEditDirty(false);
              },
            });
            return;
          }
          setIsEditingInfo(false);
        }}
      >
        취소
      </Button>
      <Button
        type="submit"
        form="student-detail-edit-form"
        variant="primary"
        size="sm"
        disabled={isEditSubmitting}
        leftIcon={<Save className="w-3.5 h-3.5" />}
      >
        {isEditSubmitting ? '저장 중…' : '수정 저장'}
      </Button>
    </div>
  ) : undefined;

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={`${student.name} 상세 정보`}
        maxWidth="4xl"
        hideHeader={true}
        scrollable={false}
        intent={showInfoEditFooter ? 'form' : 'view'}
        dirty={showInfoEditFooter && isEditDirty}
        footer={editFooter}
        dialogClassName="h-[88dvh] sm:h-[78dvh] sm:max-h-[720px]"
      >
        <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex flex-col sm:flex-row items-start justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white text-sm font-extrabold shadow-sm shrink-0"
              style={{ backgroundColor: student.avatarColor || '#4f46e5' }}
            >
              {(student.name || '?').slice(0, 1)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                  {student.name}
                </h3>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${modal.statusBadge.bg}`}>
                  {modal.statusBadge.label}
                </span>
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-bold border ${modal.levelColor}`}>
                  {student.level}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 flex-wrap text-xs text-slate-500">
                <span>{instructorTerm}: {student.teacherName || '-'}</span>
                <span className="text-slate-300">·</span>
                <span>다음 {lessonTerm}: <strong className="font-semibold text-slate-700">{modal.summary.nextClass}</strong></span>
                {canTuition &&
                  (tuitionStatus.hasUnpaid ||
                    modal.allInvoices.some(
                      (inv) =>
                        inv.status !== 'cancelled' &&
                        (!inv.yearMonth || inv.yearMonth <= yearMonthLocal()) &&
                        (inv.unpaidAmount || 0) > 0
                    )) && (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={handleQuickTuition}
                      className="min-h-0 h-6 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition-all shadow-xs cursor-pointer"
                    >
                      <CreditCard className="w-3 h-3" />
                      <span>
                        {tuitionStatus.hasUnpaid
                          ? tuitionStatus.badgeLabel
                          : `미납 ₩${modal.allInvoices
                              .reduce((s, inv) => s + (inv.status !== 'cancelled' ? inv.unpaidAmount || 0 : 0), 0)
                              .toLocaleString()}`}{' '}
                        즉시 수납
                      </span>
                    </Button>
                  )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Award className="w-3.5 h-3.5 text-slate-800" />}
              onClick={() => setIsReportModalOpen(true)}
              className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200 rounded-xl text-xs font-bold shadow-2xs gap-1.5"
              title="월간 성장 리포트 A4 인쇄 / PDF 저장"
            >
              {/* icon via leftIcon */}
              <span className="hidden sm:inline">성장 리포트</span>
            </Button>
            {detailExtension?.renderHeaderActions?.({ student })}
            <>
              {canEdit && (
              <Button
                type="button"
                variant={showInfoEditFooter ? 'primary' : 'outline'}
                size="icon-md"
                onClick={() => {
                  if (showInfoEditFooter) {
                    setIsEditingInfo(false);
                  } else {
                    handleEnterEditMode();
                  }
                }}
                className={
                  showInfoEditFooter
                    ? 'rounded-xl'
                    : 'text-slate-600 hover:text-slate-800 bg-white border-slate-200 rounded-xl hover:bg-slate-50'
                }
                title={showInfoEditFooter ? '보기 모드로 돌아가기' : `${customerLabel} 정보 수정`}
                aria-label={`${customerLabel} 정보 수정`}
              >
                <Edit className="w-4 h-4" />
              </Button>
              )}
              {canWithdraw && (
              <Button
                type="button"
                variant="outline"
                size="icon-md"
                onClick={modal.handleWithdraw}
                className={`bg-white border-slate-200 rounded-xl ${
                  student.status === 'withdrawn'
                    ? 'text-emerald-600 hover:bg-emerald-50'
                    : 'text-slate-500 hover:text-amber-700 hover:bg-amber-50'
                }`}
                title={
                  student.status === 'withdrawn'
                    ? '재원 복귀'
                    : `${modal.exitActionLabel} 처리`
                }
                aria-label={
                  student.status === 'withdrawn'
                    ? '재원 복귀'
                    : `${modal.exitActionLabel} 처리`
                }
              >
                {student.status === 'withdrawn' ? (
                  <UserCheck className="w-4 h-4" />
                ) : (
                  <UserMinus className="w-4 h-4" />
                )}
              </Button>
              )}
            </>
            <Button
              type="button"
              variant="outline"
              size="icon-md"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-700 bg-white border-slate-200 rounded-xl hover:bg-slate-50"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
        </div>

        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <nav
            aria-label={`${customerLabel} 상세 탭`}
            className="flex items-center gap-1 px-4 py-2 border-b border-slate-200 bg-white overflow-x-auto shrink-0 scrollbar-none"
          >
            {visibleTabs.map((tab) => {
              const isActive = modal.currentTab === tab.id;
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant={isActive ? 'primary' : 'ghost'}
                  size="sm"
                  leftIcon={tab.icon}
                  onClick={() => handleTabChange(tab.id)}
                  className={`min-h-0 h-8 py-1 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                </Button>
              );
            })}
          </nav>

          <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {modal.currentTab === 'info' && (
                isEditingInfo ? (
                  <StudentDetailInfoEditPanel
                    student={student}
                    formId="student-detail-edit-form"
                    onSubmittingChange={setIsEditSubmitting}
                    onDirtyChange={setIsEditDirty}
                    onSaved={() => {
                      setIsEditingInfo(false);
                      setIsEditDirty(false);
                      modal.triggerRefresh();
                    }}
                  />
                ) : (
                  <StudentDetailInfoTab
                    student={student}
                    guardians={modal.guardians}
                    totalPracticeMinutes={modal.totalPracticeMinutes}
                    attendanceEnabled={modal.attendanceEnabled}
                    isAdmin={modal.isAdmin}
                    isSupabaseConfigured={modal.isSupabaseConfigured}
                    levelLabel={modal.industryPlugin.levelLabel}
                    showPickupFields={modal.industryPlugin.showPickupFields}
                    onEdit={() => handleEnterEditMode()}
                    showGuardianContact={canCall}
                    showTuition={canTuition}
                    canEditStudent={canEdit}
                    onOpenGuardianLink={() => modal.setGuardianLinkOpen(true)}
                  />
                )
              )}

              {modal.currentTab === 'classes' && (
                <StudentDetailClassesTab
                  enrolledClasses={modal.enrolledClasses}
                  allClasses={modal.allClasses}
                  canEditStudent={canEdit}
                  onSaveClasses={handleSaveClasses}
                />
              )}

              {modal.currentTab === 'attendance' && (
                <StudentDetailAttendanceTab
                  allAttendance={modal.allAttendance}
                  totalAttCount={modal.totalAttCount}
                  presentCount={modal.presentCount}
                  attRate={modal.attRate}
                  isAddAttOpen={modal.attendance.isAddAttOpen}
                  setIsAddAttOpen={modal.attendance.setIsAddAttOpen}
                  newAttDate={modal.attendance.newAttDate}
                  setNewAttDate={modal.attendance.setNewAttDate}
                  newAttStatus={modal.attendance.newAttStatus}
                  setNewAttStatus={modal.attendance.setNewAttStatus}
                  newAttMemo={modal.attendance.newAttMemo}
                  setNewAttMemo={modal.attendance.setNewAttMemo}
                  newAttClassId={modal.attendance.newAttClassId}
                  setNewAttClassId={modal.attendance.setNewAttClassId}
                  attendanceClassOptions={modal.attendance.attendanceClassOptions}
                  onSaveAttendance={modal.attendance.onSave}
                />
              )}

              {modal.currentTab === 'tuition' && canTuition && (
                <StudentDetailTuitionTab
                  allInvoices={modal.allInvoices}
                  billingSummary={modal.billingSummary}
                  studentSales={modal.studentSales}
                  payInvoiceId={modal.tuition.payInvoiceId}
                  setPayInvoiceId={modal.tuition.setPayInvoiceId}
                  payAmount={modal.tuition.payAmount}
                  setPayAmount={modal.tuition.setPayAmount}
                  payMethod={modal.tuition.payMethod}
                  setPayMethod={modal.tuition.setPayMethod}
                  payMemo={modal.tuition.payMemo}
                  setPayMemo={modal.tuition.setPayMemo}
                  onOpenPayModal={(inv) => setQuickPayInvoice(inv)}
                  onProcessPayment={modal.tuition.onProcessPayment}
                  onOpenTextbookSale={() => modal.textbooks.setIsStudentSaleModalOpen(true)}
                  onOpenTextbookTab={() => modal.setCurrentTab('textbooks')}
                  onOpenTextbookPayment={(sale) => {
                    modal.textbooks.setSelectedStudentSaleForPay(sale);
                    modal.textbooks.setIsStudentTbPaymentModalOpen(true);
                  }}
                />
              )}

              {modal.currentTab === 'consultations' && (
                <StudentDetailConsultationsTab
                  allConsultations={modal.allConsultations}
                  isAddCstOpen={modal.consultations.isAddCstOpen}
                  setIsAddCstOpen={modal.consultations.setIsAddCstOpen}
                  newCstType={modal.consultations.newCstType}
                  setNewCstType={modal.consultations.setNewCstType}
                  newCstContent={modal.consultations.newCstContent}
                  setNewCstContent={modal.consultations.setNewCstContent}
                  newCstResult={modal.consultations.newCstResult}
                  setNewCstResult={modal.consultations.setNewCstResult}
                  newCstNextDate={modal.consultations.newCstNextDate}
                  setNewCstNextDate={modal.consultations.setNewCstNextDate}
                  onSaveConsultation={modal.consultations.onSave}
                />
              )}

              {modal.currentTab === 'memo' && <StudentDetailMemoTab student={student} />}
              {detailExtension?.renderExtraTab?.({ tab: modal.currentTab, student, modal })}
            </div>
          </div>
        </div>
      </Modal>

      {detailExtension?.renderModals?.({
        student,
        textbooks: modal.textbooks,
        triggerRefresh: modal.triggerRefresh,
        onCloseDetail: onClose,
      })}

      {renderGuardianInvite({
        studentId: student.id,
        studentName: student.name,
        isOpen: modal.guardianLinkOpen,
        onClose: () => modal.setGuardianLinkOpen(false),

      })}

      <StudentGrowthReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        student={student}
      />

      {quickPayInvoice &&
        renderCombinedPaymentModal({
          student: { id: student.id, name: student.name },
          yearMonth: quickPayInvoice.yearMonth,
          initialInvoiceId: quickPayInvoice.id,
          onSuccess: () => {
            setQuickPayInvoice(null);
            modal.triggerRefresh();
          },
          onClose: () => setQuickPayInvoice(null),
        })}
    </>
  );
};
