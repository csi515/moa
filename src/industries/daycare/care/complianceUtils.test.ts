import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getChildRecordGaps } from './childRecordGaps';
import {
  defaultSafetyItems,
  findHealthCert,
  healthCertDaysLeft,
  healthCertWarningLabel,
  isHealthCertWarning,
  mealDisposeAt,
} from './complianceUtils';
import type { ChildLegalRecord, StaffHealthCert } from './types';
import { HEALTH_CERT_WARN_DAYS, MEAL_SAMPLE_HOLD_HOURS } from './types';

describe('daycare care complianceUtils', () => {
  const fixedNow = new Date('2026-06-15T12:00:00');

  it('computes health certificate remaining days and warning states deterministically', () => {
    assert.equal(healthCertDaysLeft(undefined, fixedNow), null);
    assert.equal(healthCertDaysLeft('invalid-date', fixedNow), null);
    assert.equal(healthCertDaysLeft('2026-06-15', fixedNow), 1);
    assert.equal(healthCertDaysLeft('2026-06-14', fixedNow), 0);
    assert.equal(healthCertDaysLeft('2026-06-10', fixedNow), -4);

    assert.equal(isHealthCertWarning(undefined, fixedNow), true);
    assert.equal(isHealthCertWarning('2026-06-20', fixedNow), true);
    assert.equal(
      isHealthCertWarning(`2026-08-01`, fixedNow),
      healthCertDaysLeft('2026-08-01', fixedNow)! <= HEALTH_CERT_WARN_DAYS
    );
  });

  it('formats Korean health certificate warning labels', () => {
    assert.equal(healthCertWarningLabel(undefined, fixedNow), '보건증 미등록');
    assert.equal(healthCertWarningLabel('bad-input', fixedNow), '보건증 미등록');
    assert.equal(healthCertWarningLabel('2026-06-10', fixedNow), '보건증 만료 4일');
    assert.equal(healthCertWarningLabel('2026-06-14', fixedNow), '보건증 오늘 만료');
    assert.equal(healthCertWarningLabel('2026-06-25', fixedNow), '보건증 D-11');
  });

  it('adds meal sample retention hours to disposal timestamp', () => {
    const storedAt = '2026-06-15T03:00:00.000Z';
    const expected = new Date(
      new Date(storedAt).getTime() + MEAL_SAMPLE_HOLD_HOURS * 60 * 60 * 1000
    ).toISOString();
    assert.equal(mealDisposeAt(storedAt), expected);
  });

  it('finds health certificates by teacherId and returns default safety checklists', () => {
    const certs = [
      { id: 'h1', teacherId: 't-1', teacherName: '김교사', expiresAt: '2026-12-31' },
      { id: 'h2', teacherId: 't-2', teacherName: '이교사', expiresAt: '2026-07-01' },
    ] as StaffHealthCert[];

    assert.equal(findHealthCert(certs, 't-2')?.id, 'h2');
    assert.equal(findHealthCert(certs, 'missing'), undefined);

    const fireItems = defaultSafetyItems('fire_drill');
    assert.equal(fireItems.length, 4);
    assert.equal(fireItems.every((item) => item.checked === false), true);
    assert.equal(fireItems.some((item) => item.label === '대피 경로 안내'), true);

    const safetyItems = defaultSafetyItems('safety_check');
    assert.equal(safetyItems.length, 4);
    assert.equal(safetyItems.some((item) => item.label === '소화기'), true);
  });
});

describe('daycare getChildRecordGaps', () => {
  it('returns all four gaps when record is undefined', () => {
    assert.deepEqual(getChildRecordGaps(undefined, 2026), [
      'vaccine',
      'checkup',
      'allergy',
      'pickup',
    ]);
  });

  it('detects outdated health checkup year and blank allergy/pickup entries', () => {
    const partialRecord = {
      vaccinationCheckedAt: '2026-03-01',
      healthCheckDate: '2025-11-10',
      allergyNote: '   ',
      authorizedPickups: [{ name: '  ', relation: '조모', phone: '010-0000-0000' }],
    } as ChildLegalRecord;

    assert.deepEqual(getChildRecordGaps(partialRecord, 2026), ['checkup', 'allergy', 'pickup']);
  });

  it('returns empty list when all statutory child record items are complete', () => {
    const completeRecord = {
      vaccinationCheckedAt: '2026-03-01',
      healthCheckDate: '2026-04-20',
      allergyNote: '없음',
      authorizedPickups: [{ name: '김보호자', relation: '모', phone: '010-1234-5678' }],
    } as ChildLegalRecord;

    assert.deepEqual(getChildRecordGaps(completeRecord, 2026), []);
  });
});
