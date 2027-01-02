import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  saveGenericEntityRecord,
  listGenericEntityRecords,
  deleteGenericEntityRecord,
  type GenericEntityDbRow,
  type GenericEntityRecord,
  type GenericEntitySupabaseClient,
} from './genericEntityStorage';

// 모의 브라우저 localStorage 환경 세팅
const mockStorage = new Map<string, string>();
(globalThis as unknown as { window: { localStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> } }).window = {
  localStorage: {
    getItem: (key: string) => mockStorage.get(key) || null,
    setItem: (key: string, val: string) => {
      mockStorage.set(key, val);
    },
    removeItem: (key: string) => {
      mockStorage.delete(key);
    },
  },
};

describe('Generic Entity Storage Engine (Step 4)', () => {
  beforeEach(() => {
    mockStorage.clear();
  });

  it('로컬 폴백 환경에서 제네릭 엔터티(recipe_bom) 레코드를 저장하고 조회할 수 있다', async () => {
    const orgId = 'org-test-123';
    const entityType = 'recipe_bom';

    const sampleBom: GenericEntityRecord<{ menuName: string; cost: number; ingredients: string[] }> = {
      organizationId: orgId,
      entityType,
      recordKey: 'MENU-001',
      payload: {
        menuName: '아메리카노',
        cost: 450,
        ingredients: ['원두 20g', '정제수 300ml'],
      },
    };

    const saved = await saveGenericEntityRecord(sampleBom);
    assert.ok(saved.id);
    assert.equal(saved.recordKey, 'MENU-001');
    assert.equal(saved.payload.menuName, '아메리카노');

    // 목록 조회
    const list = await listGenericEntityRecords<{ menuName: string }>(orgId, entityType);
    assert.equal(list.length, 1);
    assert.equal(list[0].payload.menuName, '아메리카노');

    // recordKey 필터 조회
    const filtered = await listGenericEntityRecords(orgId, entityType, { recordKey: 'MENU-001' });
    assert.equal(filtered.length, 1);

    const nonExistent = await listGenericEntityRecords(orgId, entityType, { recordKey: 'MENU-999' });
    assert.equal(nonExistent.length, 0);
  });

  it('모의 Supabase 클라이언트가 주어지면 DB 호출을 우선 수행한다', async () => {
    const orgId = 'org-db-456';
    const entityType = 'digital_contract';

    const dbTable: GenericEntityDbRow[] = [];
    const makeSelectQuery = (filters: Array<[string, string]> = []) => ({
      eq: (col: string, val: string) => makeSelectQuery([...filters, [col, val]]),
      order: async () => ({
        data: dbTable.filter((r) =>
          filters.every(([col, val]) => String(r[col as keyof GenericEntityDbRow] ?? '') === val)
        ),
        error: null,
      }),
    });
    const makeDeleteQuery = () => {
      const promise = Promise.resolve({ error: null });
      return {
        eq: () => makeDeleteQuery(),
        then: promise.then.bind(promise),
      };
    };
    const mockSupabase: GenericEntitySupabaseClient = {
      from: () => ({
        upsert: (payload: GenericEntityDbRow) => ({
          select: () => ({
            single: async () => {
              dbTable.push(payload);
              return { data: payload, error: null };
            },
          }),
        }),
        select: () => makeSelectQuery(),
        delete: () => makeDeleteQuery(),
      }),
    };

    const contractRecord = {
      organizationId: orgId,
      entityType,
      recordKey: 'CONT-2026-01',
      payload: {
        customerName: '홍길동',
        totalAmount: 1500000,
        signedAt: '2026-10-18T00:00:00Z',
      },
    };

    const saved = await saveGenericEntityRecord(contractRecord, mockSupabase);
    assert.ok(saved.id);
    assert.equal(saved.recordKey, 'CONT-2026-01');

    // DB 테이블에 들어갔는지 검증
    assert.equal(dbTable.length, 1);
    assert.equal(dbTable[0].organization_id, orgId);
    assert.equal(dbTable[0].entity_type, entityType);
  });

  it('Supabase 오류가 발생하면 로컬 폴백으로 숨기지 않고 예외를 전파한다', async () => {
    const failingSelect = () => ({
      eq: () => failingSelect(),
      order: async () => ({ data: null, error: { message: 'RLS denied', code: '42501' } }),
    });
    const failingDelete = () => {
      const promise = Promise.resolve({ error: { message: 'delete denied', code: '42501' } });
      return {
        eq: () => failingDelete(),
        then: promise.then.bind(promise),
      };
    };
    const failingSupabase: GenericEntitySupabaseClient = {
      from: () => ({
        upsert: () => ({
          select: () => ({
            single: async () => ({ data: null, error: { message: 'insert denied', code: '42501' } }),
          }),
        }),
        select: () => failingSelect(),
        delete: () => failingDelete(),
      }),
    };

    await assert.rejects(
      () =>
        saveGenericEntityRecord(
          { organizationId: 'org-err', entityType: 'treatment_chart', payload: { ok: false } },
          failingSupabase
        ),
      /insert denied/
    );
    assert.equal(mockStorage.size, 0, 'DB 저장 실패 시 localStorage에 쓰지 않아야 한다');

    await assert.rejects(
      () => listGenericEntityRecords('org-err', 'treatment_chart', { supabaseClient: failingSupabase }),
      /RLS denied/
    );

    await assert.rejects(
      () => deleteGenericEntityRecord('org-err', 'treatment_chart', 'rec-1', failingSupabase),
      /delete denied/
    );
  });

  it('레코드를 삭제할 수 있다', async () => {
    const orgId = 'org-test-del';
    const entityType = 'treatment_chart';

    const item = await saveGenericEntityRecord({
      organizationId: orgId,
      entityType,
      recordKey: 'CHART-01',
      payload: { notes: '초진 상담' },
    });

    let list = await listGenericEntityRecords(orgId, entityType);
    assert.equal(list.length, 1);

    await deleteGenericEntityRecord(orgId, entityType, item.id!);

    list = await listGenericEntityRecords(orgId, entityType);
    assert.equal(list.length, 0);
  });
});
