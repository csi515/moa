import assert from 'node:assert/strict';
import {
  mapConsultationToStudentDraft,
  inferStudentLevelFromCourse,
} from './consultationStudentMapper';
import { serializeChildEnrollmentMessage } from '@/core/public/childEnrollmentPayload';

function testLevelInference() {
  assert.equal(inferStudentLevelFromCourse('체르니 100번'), '중급');
  assert.equal(inferStudentLevelFromCourse('바이엘 2권'), '초급');
  assert.equal(inferStudentLevelFromCourse('예중 입시 준비'), '고급');
  assert.equal(inferStudentLevelFromCourse('피아노 처음 배워요'), '기초');
}

function testMapConsultationToStudentDraft() {
  const lead = {
    consultationId: 'lead-123',
    studentName: '김피아노',
    parentName: '김학부모',
    phone: '010-9876-5432',
    coursePreference: '바이엘 4권',
    notes: '손가락 힘이 좋고 악보를 잘 읽음. 화/목 15시 희망',
  };

  const draft = mapConsultationToStudentDraft(lead);

  assert.equal(draft.id, '');
  assert.equal(draft.name, '김피아노');
  assert.equal(draft.parentName, '김학부모');
  assert.equal(draft.parentPhone, '010-9876-5432');
  assert.equal(draft.level, '초급');
  assert.equal(draft.consultationId, 'lead-123');
  assert.match(draft.specialNotes, /상담 연동/);
  assert.match(draft.specialNotes, /바이엘 4권/);
  assert.match(draft.specialNotes, /손가락 힘이 좋고/);
}

testLevelInference();
testMapConsultationToStudentDraft();

const structuredMsg = serializeChildEnrollmentMessage({
  studentName: '이서연',
  birthDate: '2018-03-10',
  gender: 'F',
  school: '행복초등학교',
  studentPhone: '010-1111-2222',
  parentName: '이미영',
  relationship: '어머니',
  parentPhone: '010-3333-4444',
  address: '서울시 강남구',
  preferredTime: '월/수 15:00',
  notes: '바이엘 1권 경험',
});
const mappedChild = mapConsultationToStudentDraft({
  consultationId: 'lead-child',
  parentName: '이미영',
  phone: '010-3333-4444',
  notes: structuredMsg,
});
assert.equal(mappedChild.name, '이서연');
assert.equal(mappedChild.birthDate, '2018-03-10');
assert.equal(mappedChild.gender, 'F');
assert.equal(mappedChild.school, '행복초등학교');
assert.equal(mappedChild.phone, '010-1111-2222');
assert.equal(mappedChild.parentName, '이미영');
assert.equal(mappedChild.parentPhone, '010-3333-4444');
assert.equal(mappedChild.address, '서울시 강남구');
assert.equal(mappedChild.level, '초급');

console.log('consultationStudentMapper.test.ts: ok');
