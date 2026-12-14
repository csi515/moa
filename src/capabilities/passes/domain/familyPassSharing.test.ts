import assert from 'node:assert/strict';
import {
  validateFamilyPassDeduction,
  type FamilyGroup,
  type SharedPass,
} from './familyPassSharing';

const pass: SharedPass = {
  id: 'p1',
  primaryCustomerId: 'parent-1',
  totalCount: 10,
  remainingCount: 5,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  status: 'ACTIVE',
  sharedFamilyGroupId: 'fg-1',
};

const group: FamilyGroup = {
  groupId: 'fg-1',
  representativeCustomerId: 'parent-1',
  groupName: '테스트 가족',
  members: [
    { memberId: 'child-1', name: '자녀1', relationship: 'CHILD', isActive: true, dailyDeductionLimit: 1 },
    { memberId: 'child-2', name: '자녀2', relationship: 'CHILD', isActive: false },
  ],
};

assert.equal(validateFamilyPassDeduction(pass, group, 'child-1', '2026-06-01', 0).valid, true);
assert.equal(
  validateFamilyPassDeduction(pass, group, 'child-2', '2026-06-01', 0).reason,
  'MEMBER_INACTIVE'
);
assert.equal(
  validateFamilyPassDeduction(pass, group, 'stranger', '2026-06-01', 0).reason,
  'MEMBER_NOT_FOUND'
);

console.log('familyPassSharing.test.ts: ok');
