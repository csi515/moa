import assert from 'node:assert/strict';
import {
  DAY_ATTENDANCE_CLASS_ID,
  pickUniqueDayAttendanceStatuses,
} from './dayAttendance';

const summary = pickUniqueDayAttendanceStatuses([
  { date: '2026-12-14', status: 'absent', studentId: 's1', classId: 'c1' },
  { date: '2026-12-14', status: 'present', studentId: 's1', classId: DAY_ATTENDANCE_CLASS_ID },
  { date: '2026-12-14', status: 'late', studentId: 's2', classId: 'c1' },
]);

assert.deepEqual(summary, { present: 1, absent: 0, late: 1 });
console.log('dayAttendance.test.ts: ok');
