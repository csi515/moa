import { getCoreClient } from '@/lib/supabase';
import type { CustomerJoinRequest, JoinRequestType } from '@/core/customer/joinTypes';

/**
 * 공개 상담 신청·처리 Service (사업주 상담 허브 전용).
 * RPC/테이블 접근은 getCoreClient()를 사용한다 (ARCHITECTURE 표준).
 */
export const customerJoinService = {
  async getOrgJoinRequests(
    orgId: string,
    status?: string,
    requestType?: JoinRequestType
  ): Promise<CustomerJoinRequest[]> {
    let query = getCoreClient()
      .from('customer_join_requests')
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: true });

    if (status) {
      query = query.eq('status', status);
    }
    if (requestType) {
      query = query.eq('request_type', requestType);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Failed to fetch organization join requests:', error);
      throw new Error('신청 목록을 가져오는데 실패했습니다');
    }

    return (data || []) as CustomerJoinRequest[];
  },

  async approveJoinRequest(requestId: string, role: 'customer' | 'member' = 'customer'): Promise<void> {
    const { error } = await getCoreClient().rpc('approve_customer_join_request', {
      p_request_id: requestId,
      p_role: role,
    });

    if (error) {
      console.error('Failed to approve join request:', error);
      throw new Error('처리에 실패했습니다');
    }
  },

  async rejectJoinRequest(requestId: string, reason?: string): Promise<void> {
    const { error } = await getCoreClient().rpc('reject_customer_join_request', {
      p_request_id: requestId,
      p_reject_reason: reason || null,
    });

    if (error) {
      console.error('Failed to reject join request:', error);
      throw new Error('반려에 실패했습니다');
    }
  },
};
