/**
 * Generic Entity Storage Engine.
 *
 * 18개 Long-tail Capability(recipe_bom, digital_contract, table_order_kds 등)를
 * 업종별 개별 테이블 신설 없이 `core.generic_entity_records` (JSONB) 단일 테이블을 통해
 * 완벽한 멀티테넌트(RLS) 클라우드 DB로 영속화하고,
 * 오프라인/테스트 환경에서는 테넌트 격리 로컬스토리지로 graceful fallback을 제공합니다.
 *
 * 아키텍처 규칙:
 * - core 계층에 위치하므로 capability/industry 모듈을 직접 import하지 않습니다.
 * - @/types barrel을 import하지 않습니다.
 */

import { getTenantStorageKey } from '../../shared/utils/tenantStorage';

export interface GenericEntityRecord<T = Record<string, unknown>> {
  id?: string;
  organizationId: string;
  entityType: string;
  referenceId?: string | null;
  recordKey?: string | null;
  payload: T;
  createdAt?: string;
  updatedAt?: string;
}

export interface GenericEntityDbRow {
  id: string;
  organization_id: string;
  entity_type: string;
  reference_id: string | null;
  record_key: string | null;
  payload: unknown;
  created_at: string;
  updated_at: string;
}

export interface GenericEntityDbError {
  message: string;
  code?: string | null;
}

interface GenericEntityUpsertBuilder {
  select: () => {
    single: () => PromiseLike<{ data: GenericEntityDbRow | null; error: GenericEntityDbError | null }>;
  };
}

interface GenericEntitySelectQuery {
  eq: (column: string, value: string) => GenericEntitySelectQuery;
  order: (
    column: string,
    options?: { ascending?: boolean }
  ) => PromiseLike<{ data: GenericEntityDbRow[] | null; error: GenericEntityDbError | null }>;
}

interface GenericEntityDeleteQuery {
  eq: (column: string, value: string) => GenericEntityDeleteQuery &
    PromiseLike<{ error: GenericEntityDbError | null }>;
}

export interface GenericEntitySupabaseClient {
  from: (table: 'generic_entity_records') => {
    upsert: (values: GenericEntityDbRow) => GenericEntityUpsertBuilder;
    select: (columns?: string) => GenericEntitySelectQuery;
    delete: () => GenericEntityDeleteQuery;
  };
}

function mapDbRowToRecord<T>(row: GenericEntityDbRow): GenericEntityRecord<T> {
  return {
    id: row.id,
    organizationId: row.organization_id,
    entityType: row.entity_type,
    referenceId: row.reference_id,
    recordKey: row.record_key,
    payload: row.payload as T,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toError(context: string, err: unknown): Error {
  if (err instanceof Error) return err;
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    return new Error(`${context}: ${err.message}`);
  }
  return new Error(`${context}: 알 수 없는 데이터베이스 오류`);
}

/**
 * 인메모리 / 로컬 폴백 저장소 키 생성
 */
function getStorageKey(organizationId: string, entityType: string): string {
  return getTenantStorageKey(`moa_generic_${entityType}_${organizationId}`);
}

/**
 * 브라우저 로컬 저장소에서 목록 조회 (Supabase 미구성/오프라인 전용)
 */
function getLocalRecords<T>(organizationId: string, entityType: string): GenericEntityRecord<T>[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const key = getStorageKey(organizationId, entityType);
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as GenericEntityRecord<T>[]) : [];
  } catch {
    return [];
  }
}

/**
 * 브라우저 로컬 저장소에 목록 저장 (Supabase 미구성/오프라인 전용)
 */
function setLocalRecords<T>(
  organizationId: string,
  entityType: string,
  records: GenericEntityRecord<T>[]
): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    const key = getStorageKey(organizationId, entityType);
    window.localStorage.setItem(key, JSON.stringify(records));
  } catch {
    // 쿼터 초과 등 방어
  }
}

/**
 * 제네릭 엔터티 레코드 단건 저장 (생성 또는 갱신)
 * - supabaseClient가 제공되면 반드시 DB 저장 결과를 반환하거나 오류를 throw한다(조용한 로컬 폴백 금지).
 * - supabaseClient가 없을 때(미구성/로컬 테스트)만 테넌트 격리 localStorage를 사용한다.
 */
export async function saveGenericEntityRecord<T = Record<string, unknown>>(
  record: GenericEntityRecord<T>,
  supabaseClient?: GenericEntitySupabaseClient
): Promise<GenericEntityRecord<T>> {
  const now = new Date().toISOString();
  const targetId =
    record.id ||
    (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `gen_${Date.now()}`);

  const itemToSave: GenericEntityRecord<T> = {
    ...record,
    id: targetId,
    createdAt: record.createdAt || now,
    updatedAt: now,
  };

  // 1. Supabase 클라이언트가 제공되면 DB에 저장하고 실패 시 오류를 정직하게 전파
  if (supabaseClient && typeof supabaseClient.from === 'function') {
    const dbPayload: GenericEntityDbRow = {
      id: targetId,
      organization_id: itemToSave.organizationId,
      entity_type: itemToSave.entityType,
      reference_id: itemToSave.referenceId || null,
      record_key: itemToSave.recordKey || null,
      payload: itemToSave.payload,
      created_at: itemToSave.createdAt ?? now,
      updated_at: itemToSave.updatedAt ?? now,
    };

    try {
      const { data, error } = await supabaseClient
        .from('generic_entity_records')
        .upsert(dbPayload)
        .select()
        .single();

      if (error) {
        throw toError(`generic_entity_records 저장 실패 (${record.entityType})`, error);
      }
      if (!data) {
        throw new Error(`generic_entity_records 저장 실패 (${record.entityType}): 응답 데이터 없음`);
      }
      return mapDbRowToRecord<T>(data);
    } catch (err) {
      throw toError(`generic_entity_records 저장 실패 (${record.entityType})`, err);
    }
  }

  // 2. Supabase 미구성 환경 전용 로컬스토리지 저장
  const existing = getLocalRecords<T>(record.organizationId, record.entityType);
  const idx = existing.findIndex(
    (r) => r.id === targetId || (record.recordKey && r.recordKey === record.recordKey)
  );

  if (idx >= 0) {
    existing[idx] = itemToSave;
  } else {
    existing.push(itemToSave);
  }

  setLocalRecords(record.organizationId, record.entityType, existing);
  return itemToSave;
}

/**
 * 제네릭 엔터티 레코드 목록 조회
 * - supabaseClient가 제공되면 실패 시 오류를 throw한다(stale 로컬 데이터 은닉 방지).
 */
export async function listGenericEntityRecords<T = Record<string, unknown>>(
  organizationId: string,
  entityType: string,
  options?: {
    recordKey?: string;
    referenceId?: string;
    supabaseClient?: GenericEntitySupabaseClient;
  }
): Promise<GenericEntityRecord<T>[]> {
  // 1. Supabase DB 조회
  if (options?.supabaseClient && typeof options.supabaseClient.from === 'function') {
    try {
      let query = options.supabaseClient
        .from('generic_entity_records')
        .select('*')
        .eq('organization_id', organizationId)
        .eq('entity_type', entityType);

      if (options.recordKey) {
        query = query.eq('record_key', options.recordKey);
      }
      if (options.referenceId) {
        query = query.eq('reference_id', options.referenceId);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) {
        throw toError(`generic_entity_records 조회 실패 (${entityType})`, error);
      }
      if (!Array.isArray(data)) {
        throw new Error(`generic_entity_records 조회 실패 (${entityType}): 비정상 응답`);
      }
      return data.map((row) => mapDbRowToRecord<T>(row));
    } catch (err) {
      throw toError(`generic_entity_records 조회 실패 (${entityType})`, err);
    }
  }

  // 2. Supabase 미구성 환경 전용 로컬스토리지 조회
  let list = getLocalRecords<T>(organizationId, entityType);
  if (options?.recordKey) {
    list = list.filter((r) => r.recordKey === options.recordKey);
  }
  if (options?.referenceId) {
    list = list.filter((r) => r.referenceId === options.referenceId);
  }

  return list;
}

/**
 * 제네릭 엔터티 레코드 단건 삭제
 * - supabaseClient가 제공되면 실패 시 오류를 throw한다.
 */
export async function deleteGenericEntityRecord(
  organizationId: string,
  entityType: string,
  recordId: string,
  supabaseClient?: GenericEntitySupabaseClient
): Promise<boolean> {
  // 1. Supabase DB 삭제
  if (supabaseClient && typeof supabaseClient.from === 'function') {
    try {
      const { error } = await supabaseClient
        .from('generic_entity_records')
        .delete()
        .eq('organization_id', organizationId)
        .eq('entity_type', entityType)
        .eq('id', recordId);

      if (error) {
        throw toError(`generic_entity_records 삭제 실패 (${entityType})`, error);
      }
      return true;
    } catch (err) {
      throw toError(`generic_entity_records 삭제 실패 (${entityType})`, err);
    }
  }

  // 2. Supabase 미구성 환경 전용 로컬스토리지 삭제
  const existing = getLocalRecords(organizationId, entityType);
  const filtered = existing.filter((r) => r.id !== recordId);
  setLocalRecords(organizationId, entityType, filtered);
  return true;
}
