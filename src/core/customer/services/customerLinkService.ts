import { getCoreClient } from '@/lib/supabase';
import { sanitizePostgrestLike } from '@/shared/utils/postgrestFilter';

export interface EnsureGuestCustomerParams {
  organizationId: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  /** walk_in | phone_booking | reservation | retail_sale 등 */
  source?: string;
}

/** Core Customer 검색/표시용 최소 행 (User 연동 없음) */
export interface CustomerSearchResult {
  id: string;
  name: string;
  phone: string | null;
}

/** Core Customer 상세 표시용 — 기존 customers 컬럼만 (스키마 변경 없음) */
export interface CustomerProfile extends CustomerSearchResult {
  email: string | null;
  status: string;
  createdAt: string;
  /** User 연동 여부 (user_id 존재) */
  isLinked: boolean;
  memo?: string | null;
  metadata?: unknown;
}

/** Core Customer 검색/조회 Service (사업장 고객 관리용) */
export const customerLinkService = {
  /**
   * 조직 내 Core Customer 검색 (이름·전화).
   * core.customers 만 조회 — Retail 전용 테이블 없음.
   */
  async searchCustomers(
    organizationId: string,
    query: string,
    limit = 20
  ): Promise<CustomerSearchResult[]> {
    const client = getCoreClient();
    const q = query.trim();
    let builder = client
      .from('customers')
      .select('id, name, phone')
      .eq('organization_id', organizationId)
      .order('name', { ascending: true })
      .limit(limit);

    if (q) {
      const safe = sanitizePostgrestLike(q);
      if (safe) {
        builder = builder.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%`);
      }
    }

    const { data, error } = await builder;
    if (error) throw error;
    return ((data as CustomerSearchResult[] | null) ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
    }));
  },

  async getCustomerById(
    organizationId: string,
    customerId: string
  ): Promise<CustomerSearchResult | null> {
    const profile = await this.getCustomerProfile(organizationId, customerId);
    if (!profile) return null;
    return {
      id: profile.id,
      name: profile.name,
      phone: profile.phone,
    };
  },

  /**
   * Core Customer 상세 조회 (organization_id 필수).
   * 기존 customers 행만 반환 — 테이블/스키마 변경 없음.
   */
  async getCustomerProfile(
    organizationId: string,
    customerId: string
  ): Promise<CustomerProfile | null> {
    const { data, error } = await getCoreClient()
      .from('customers')
      .select('id, name, phone, email, status, created_at, user_id, memo, metadata')
      .eq('organization_id', organizationId)
      .eq('id', customerId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    const row = data as {
      id: string;
      name: string;
      phone: string | null;
      email: string | null;
      status: string | null;
      created_at: string;
      user_id: string | null;
      memo: string | null;
      metadata: unknown;
    };
    return {
      id: row.id,
      name: row.name,
      phone: row.phone,
      email: row.email,
      status: (row.status || 'active').trim() || 'active',
      createdAt: row.created_at,
      isLinked: Boolean(row.user_id),
      memo: row.memo,
      metadata: row.metadata,
    };
  },

  /**
   * 사업장 고객 목록 (이름순).
   * organization_id 필수 — 타 사업장 고객이 섞이지 않음.
   */
  async listCustomers(
    organizationId: string,
    limit = 200
  ): Promise<CustomerSearchResult[]> {
    const client = getCoreClient();
    const { data, error } = await client
      .from('customers')
      .select('id, name, phone')
      .eq('organization_id', organizationId)
      .order('name', { ascending: true })
      .limit(Math.min(Math.max(1, limit), 500));
    if (error) throw error;
    return ((data as CustomerSearchResult[] | null) ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      phone: row.phone,
    }));
  },

  /** 스태프용 — 앱 없이 등록된 비회원 Customer 확보 (user_id NULL) */
  async ensureGuestCustomer(params: EnsureGuestCustomerParams): Promise<string> {
    const { data, error } = await getCoreClient().rpc('ensure_guest_customer', {
      p_org_id: params.organizationId,
      p_name: params.name,
      p_phone: params.phone ?? null,
      p_email: params.email ?? null,
      p_source: params.source ?? 'walk_in',
    });

    if (error) {
      if (error.message.includes('Not allowed')) {
        throw new Error('비회원 고객을 등록할 권한이 없습니다.');
      }
      if (error.message.includes('name is required')) {
        throw new Error('고객 이름을 입력해 주세요.');
      }
      throw new Error(error.message || '비회원 고객 등록에 실패했습니다.');
    }

    return data as string;
  },
};
