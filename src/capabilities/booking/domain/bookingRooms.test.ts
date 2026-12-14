import assert from 'node:assert/strict';
import type { Booking } from '@/core/types/schedule';
import {
  findInstructorClassOverlap,
  findStaffTimeConflict,
  findTreatmentRoomConflict,
  isUnassignedCustomerRequest,
} from './bookingRooms';

const baseBooking = {
  id: 'b1',
  organizationId: 'org1',
  customerId: 'c1',
  customerName: '홍길동',
  staffId: 'st1',
  staffName: '선생님',
  serviceId: 'svc1',
  serviceName: '레슨',
  roomId: 'r1',
  roomName: '1실',
  startsAt: '2026-12-14T10:00:00',
  endsAt: '2026-12-14T11:00:00',
  status: 'confirmed',
} as Booking;

assert.equal(
  isUnassignedCustomerRequest({
    ...baseBooking,
    requestedBy: 'customer',
    staffId: '',
    status: 'scheduled',
  }),
  true
);

assert.equal(
  findStaffTimeConflict({
    staffId: 'st1',
    startsAt: '2026-12-14T10:30:00',
    endsAt: '2026-12-14T11:30:00',
    bookings: [baseBooking],
  })?.id,
  'b1'
);

assert.equal(
  findTreatmentRoomConflict({
    roomId: 'r1',
    startsAt: '2026-12-14T10:30:00',
    endsAt: '2026-12-14T11:30:00',
    bookings: [baseBooking],
  })?.id,
  'b1'
);

assert.equal(
  findInstructorClassOverlap({
    staffId: 'st1',
    serviceId: 'svc1',
    startsAt: '2026-12-14T10:00:00',
    endsAt: '2026-12-14T11:00:00',
    bookings: [baseBooking],
  }),
  undefined
);

console.log('bookingRooms.test.ts: ok');
