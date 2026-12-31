import { publishParentAlert } from '@/core/parent/services/parentAlertInfrastructure';

export interface NotifyParentTuitionUnpaidParams {
  studentId: string;
  studentName: string;
  parentPhone?: string;
  yearMonth: string;
  amount: number;
  dueDate: string;
}

/** 미납 청구 시 원내 운영 알림 이력 기록 (외부 발송/포털 푸시 미지원) */
export function notifyParentTuitionUnpaid(params: NotifyParentTuitionUnpaidParams): void {
  publishParentAlert({
    type: 'tuition_unpaid',
    title: '이용료/수강료 미납 안내',
    message: `${params.studentName}님 ${params.yearMonth} 이용료/수강료 ₩${params.amount.toLocaleString()}원이 미납입니다. (납기 ${params.dueDate})`,
    student: {
      id: params.studentId,
      name: params.studentName,
      parentPhone: params.parentPhone,
    },
    scheduledDate: params.dueDate,
    portalTab: 'tuition',
  });
}
