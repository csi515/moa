import { createNotificationsStorage } from '@/services/storage/notificationsStorage';
import type { NotificationType } from '@/core/notices/notificationTypes';

const notifications = createNotificationsStorage();

export function getNotificationsStorage() {
  return notifications;
}

export interface PublishParentAlertStudent {
  id: string;
  name: string;
  parentPhone?: string;
}

export interface PublishParentAlertParams {
  type: Extract<
    NotificationType,
    'absence' | 'makeup' | 'tuition_unpaid' | 'practice' | 'announcement'
  >;
  title: string;
  message: string;
  student: PublishParentAlertStudent;
  scheduledDate?: string;
  portalTab?: string;
  eventKey?: string;
}

/**
 * Core Operational Notification Log
 * 원내 운영 알림 이력을 저장합니다. (소비자 앱 푸시 발송은 포털 폐지로 제거됨)
 */
export function publishParentAlert(params: PublishParentAlertParams): void {
  notifications.saveNotification({
    type: params.type,
    title: params.title,
    message: params.message,
    targetStudentId: params.student.id,
    targetStudentName: params.student.name,
    targetParentPhone: params.student.parentPhone,
    targetGroup: `student:${params.student.id}`,
    recipientCount: 1,
    scheduledDate: params.scheduledDate,
    eventKey: params.eventKey,
    status: 'sent',
    sentAt: new Date().toISOString(),
  });
}
