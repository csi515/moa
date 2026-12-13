import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { FamilyGroup, FamilyMember, ReferralRecord } from '../domain/membershipReferralTreeEngine';

export async function fetchMembershipReferralData(orgId: string): Promise<{
  groups: FamilyGroup[];
  referrals: ReferralRecord[];
}> {
  if (!orgId || !isSupabaseConfigured()) {
    return { groups: [], referrals: [] };
  }
  const client = getCoreClient();
  const [groupsRes, membersRes, referralsRes] = await Promise.all([
    client
      .from('family_groups' as never)
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false }),
    client
      .from('family_group_members' as never)
      .select('*')
      .eq('organization_id', orgId),
    client
      .from('referral_rewards' as never)
      .select('*')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false }),
  ]);

  if (groupsRes.error) throw groupsRes.error;
  if (membersRes.error) throw membersRes.error;
  if (referralsRes.error) throw referralsRes.error;

  const membersByGroup = new Map<string, FamilyMember[]>();
  for (const m of (membersRes.data ?? []) as Array<Record<string, unknown>>) {
    const gId = String(m.group_id);
    const list = membersByGroup.get(gId) ?? [];
    list.push({
      memberId: String(m.customer_id || m.id),
      name: String(m.member_name ?? ''),
      relationship: String(m.relationship || 'child') as FamilyMember['relationship'],
      enrolledCoursesCount: 1,
      monthlyTuition: Number(m.monthly_tuition ?? 0),
    });
    membersByGroup.set(gId, list);
  }

  const groups: FamilyGroup[] = ((groupsRes.data ?? []) as Array<Record<string, unknown>>).map((g) => ({
    groupId: String(g.id),
    familyName: String(g.family_name ?? ''),
    representativeMemberId: String(g.representative_customer_id ?? ''),
    representativeName: String(g.representative_name ?? ''),
    members: membersByGroup.get(String(g.id)) ?? [],
    sharedCreditBalance: Number(g.shared_credit_balance ?? 0),
    createdAt: String(g.created_at ?? '').slice(0, 10),
  }));

  const referrals: ReferralRecord[] = ((referralsRes.data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    referralId: String(r.id),
    referrerMemberId: String(r.referrer_customer_id ?? ''),
    referrerName: String(r.referrer_name ?? ''),
    refereeMemberId: String(r.referred_customer_id ?? ''),
    refereeName: String(r.referred_name ?? ''),
    registeredDate: String(r.created_at ?? '').slice(0, 10),
    rewardType: 'credit_cash',
    rewardValue: Number(r.reward_amount ?? 0),
    status: r.status === 'GRANTED' ? 'rewarded' : 'pending',
  }));

  return { groups, referrals };
}

export async function createFamilyGroupRecord(
  orgId: string,
  familyName: string,
  representativeName: string
): Promise<FamilyGroup> {
  const { data, error } = await getCoreClient()
    .from('family_groups' as never)
    .insert({
      organization_id: orgId,
      family_name: familyName,
      representative_name: representativeName,
      shared_credit_balance: 0,
      discount_rate: 10,
    } as never)
    .select('*')
    .single();
  if (error) throw error;
  const row = data as Record<string, unknown>;
  return {
    groupId: String(row.id),
    familyName: String(row.family_name ?? ''),
    representativeMemberId: '',
    representativeName: String(row.representative_name ?? ''),
    members: [],
    sharedCreditBalance: 0,
    createdAt: String(row.created_at ?? '').slice(0, 10),
  };
}

export async function updateFamilyGroupCreditBalance(
  orgId: string,
  groupId: string,
  sharedCreditBalance: number
): Promise<void> {
  const { error } = await getCoreClient()
    .from('family_groups' as never)
    .update({ shared_credit_balance: sharedCreditBalance } as never)
    .eq('organization_id', orgId)
    .eq('id', groupId);
  if (error) throw error;
}

export async function addFamilyGroupMemberRecord(params: {
  orgId: string;
  groupId: string;
  customerId: string;
  memberName: string;
  monthlyTuition: number;
}): Promise<void> {
  const { error } = await getCoreClient()
    .from('family_group_members' as never)
    .insert({
      organization_id: params.orgId,
      group_id: params.groupId,
      customer_id: params.customerId,
      member_name: params.memberName,
      relationship: 'child',
      monthly_tuition: params.monthlyTuition,
    } as never);
  if (error) throw error;
}

export async function markReferralRewardGranted(orgId: string, referralId: string): Promise<void> {
  const { error } = await getCoreClient()
    .from('referral_rewards' as never)
    .update({ status: 'GRANTED', granted_at: new Date().toISOString() } as never)
    .eq('organization_id', orgId)
    .eq('id', referralId);
  if (error) throw error;
}
