/** Shared JSON and enum types for Supabase Database schemas. */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type MemberRole = 
  | 'owner' 
  | 'admin' 
  | 'manager' 
  | 'staff' 
  | 'parent' 
  | 'instructor' 
  | 'member' 
  | 'customer' 
  | 'guardian';
export type ScheduleStatus = 'scheduled' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
export type ReservationStatus = 'requested' | 'confirmed' | 'cancelled';
export type PaymentStatus = 'unpaid' | 'partial' | 'paid' | 'refunded' | 'cancelled';
export type PaymentMethod =
  | 'cash'
  | 'card'
  | 'transfer'
  | 'deposit'
  | 'online'
  | 'other'
  | 'local_currency'
  | 'onsite_card';
export type SaleStatus = 'completed' | 'cancelled' | 'refunded';
export type PointTransactionType = 'earn' | 'redeem' | 'adjust';
export type NotificationStatus = 'pending' | 'sent' | 'failed' | 'cancelled';
export type NotificationChannel = 'app' | 'email' | 'sms' | 'kakao';
export type CheckInMethod = 'pin' | 'qr' | 'nfc' | 'kiosk' | 'manual';
export type GuardianRelationship = 'father' | 'mother' | 'other' | 'self';
export type CareJournalMood = 'good' | 'normal' | 'tired' | 'sick';
export type MedicationStatus = 'requested' | 'administered' | 'cancelled';
export type CurriculumProgressStatus = 'not_started' | 'in_progress' | 'completed';
export type AssignmentStatus = 'assigned' | 'in_progress' | 'submitted' | 'reviewed';
export type AchievementType =
  | 'exam'
  | 'competition'
  | 'certificate'
  | 'grade'
  | 'recital'
  | 'other';
export type LearningReportStatus = 'draft' | 'published' | 'archived';

export type PlatformBillingStatus =
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'paused'
  | 'canceled'
  | 'expired';
export type PlatformFeatureKey = 'booking' | 'loyalty' | 'maintenance';
export type SessionPassStatus = 'active' | 'exhausted' | 'cancelled';
export type IdempotencyKeyStatus = 'processing' | 'succeeded' | 'failed';
export type OutboxEventStatus = 'pending' | 'processing' | 'processed' | 'failed';
export type OutboxEventType =
  | 'reservation.confirmed'
  | 'reservation.requested'
  | 'booking.completed'
  | 'payment.completed'
  | 'refund.completed'
  | 'pass.purchased'
  | 'staff.assigned'
  | 'waitlist.notified';
export type CustomerSessionStatus = 'active' | 'completed' | 'cancelled';
export type WaitlistStatus = 'waiting' | 'notified' | 'assigned' | 'cancelled' | 'expired';
export type OpsTaskStatus = 'open' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
export type OpsTaskPriority = 'low' | 'normal' | 'high' | 'urgent';
export type OpsIssueStatus = 'reported' | 'acknowledged' | 'in_progress' | 'resolved' | 'cancelled';
export type BathVisitStatus = 'checked_in' | 'checked_out' | 'cancelled';
export type BathRoomType = 'private' | 'family' | 'couple' | 'vip' | 'rest';
export type BathFloorType = 'ondol' | 'wood' | 'tile' | 'mixed';
export type BathServiceCategory = 'scrub' | 'massage' | 'other';
export type BathBookingKind = 'room' | 'scrub' | 'massage' | 'other';
export type BathBookingStatus = 'pending' | 'approved' | 'cancelled' | 'rejected' | 'completed';
export type PianoAttendanceStatus = 'present' | 'absent' | 'late' | 'early_leave' | 'make_up';
export type PianoInventoryTransactionType = 'inbound' | 'sale' | 'return' | 'adjust';
export type PianoTextbookPaymentStatus = 'unpaid' | 'partial' | 'paid';
