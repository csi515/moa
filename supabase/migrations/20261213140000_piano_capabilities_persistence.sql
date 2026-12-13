-- 피아노 및 공통 Capability(vehicle_shuttle, retention_marketing, membership_referral_tree) DB 영속화 스키마
-- 모든 테이블은 core.organizations(id) 기반 organization_id 테넌트 격리 및 RLS 적용

BEGIN;

-- =============================================================================
-- 1. vehicle_shuttle: 탑승 요청(shuttle_ride_requests) 및 탑승 로그
-- =============================================================================
CREATE TABLE IF NOT EXISTS core.shuttle_ride_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  route_id UUID NULL,
  customer_id UUID NULL,
  student_name TEXT NOT NULL,
  stop_name TEXT NOT NULL DEFAULT '',
  request_type TEXT NOT NULL DEFAULT 'boarding' CHECK (request_type IN ('boarding', 'drop')),
  ride_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'completed', 'cancelled')),
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shuttle_ride_requests_org_date
  ON core.shuttle_ride_requests (organization_id, ride_date DESC);

ALTER TABLE core.shuttle_ride_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shuttle_ride_requests_org_select ON core.shuttle_ride_requests;
CREATE POLICY shuttle_ride_requests_org_select ON core.shuttle_ride_requests
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS shuttle_ride_requests_org_write ON core.shuttle_ride_requests;
CREATE POLICY shuttle_ride_requests_org_write ON core.shuttle_ride_requests
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

CREATE TABLE IF NOT EXISTS core.shuttle_boarding_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  route_id TEXT NOT NULL,
  stop_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  student_name TEXT NOT NULL DEFAULT '',
  boarding_date DATE NOT NULL DEFAULT CURRENT_DATE,
  status TEXT NOT NULL DEFAULT 'WAITING' CHECK (status IN ('WAITING', 'BOARDED', 'ABSENT', 'DROPPED')),
  logged_at TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, route_id, stop_id, customer_id, boarding_date)
);

CREATE INDEX IF NOT EXISTS idx_shuttle_boarding_logs_org_date
  ON core.shuttle_boarding_logs (organization_id, boarding_date DESC);

ALTER TABLE core.shuttle_boarding_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS shuttle_boarding_logs_org_select ON core.shuttle_boarding_logs;
CREATE POLICY shuttle_boarding_logs_org_select ON core.shuttle_boarding_logs
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS shuttle_boarding_logs_org_write ON core.shuttle_boarding_logs;
CREATE POLICY shuttle_boarding_logs_org_write ON core.shuttle_boarding_logs
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

-- =============================================================================
-- 2. retention_marketing: 메시지 템플릿 및 발송 이력
-- =============================================================================
CREATE TABLE IF NOT EXISTS core.retention_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  trigger_type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, trigger_type)
);

ALTER TABLE core.retention_templates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS retention_templates_org_select ON core.retention_templates;
CREATE POLICY retention_templates_org_select ON core.retention_templates
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS retention_templates_org_write ON core.retention_templates;
CREATE POLICY retention_templates_org_write ON core.retention_templates
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

CREATE TABLE IF NOT EXISTS core.retention_dispatch_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  trigger_type TEXT NOT NULL,
  message_body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SENT' CHECK (status IN ('SENT', 'SCHEDULED', 'FAILED')),
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_retention_dispatch_logs_org_sent
  ON core.retention_dispatch_logs (organization_id, sent_at DESC);

ALTER TABLE core.retention_dispatch_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS retention_dispatch_logs_org_select ON core.retention_dispatch_logs;
CREATE POLICY retention_dispatch_logs_org_select ON core.retention_dispatch_logs
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS retention_dispatch_logs_org_write ON core.retention_dispatch_logs;
CREATE POLICY retention_dispatch_logs_org_write ON core.retention_dispatch_logs
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

-- =============================================================================
-- 3. membership_referral_tree: 가족 그룹, 구성원 및 추천 리워드
-- =============================================================================
CREATE TABLE IF NOT EXISTS core.family_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  family_name TEXT NOT NULL,
  representative_customer_id TEXT NULL,
  representative_name TEXT NOT NULL DEFAULT '',
  shared_credit_balance NUMERIC(12, 0) NOT NULL DEFAULT 0 CHECK (shared_credit_balance >= 0),
  discount_rate NUMERIC(5, 2) NOT NULL DEFAULT 10 CHECK (discount_rate >= 0 AND discount_rate <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_family_groups_org
  ON core.family_groups (organization_id);

ALTER TABLE core.family_groups ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS family_groups_org_select ON core.family_groups;
CREATE POLICY family_groups_org_select ON core.family_groups
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS family_groups_org_write ON core.family_groups;
CREATE POLICY family_groups_org_write ON core.family_groups
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

CREATE TABLE IF NOT EXISTS core.family_group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES core.family_groups(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  member_name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'child',
  monthly_tuition NUMERIC(12, 0) NOT NULL DEFAULT 0 CHECK (monthly_tuition >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organization_id, group_id, customer_id)
);

CREATE INDEX IF NOT EXISTS idx_family_group_members_group
  ON core.family_group_members (organization_id, group_id);

ALTER TABLE core.family_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS family_group_members_org_select ON core.family_group_members;
CREATE POLICY family_group_members_org_select ON core.family_group_members
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS family_group_members_org_write ON core.family_group_members;
CREATE POLICY family_group_members_org_write ON core.family_group_members
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

CREATE TABLE IF NOT EXISTS core.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  referrer_customer_id TEXT NOT NULL,
  referrer_name TEXT NOT NULL,
  referred_customer_id TEXT NOT NULL,
  referred_name TEXT NOT NULL,
  reward_amount NUMERIC(12, 0) NOT NULL DEFAULT 0 CHECK (reward_amount >= 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'GRANTED')),
  granted_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_rewards_org
  ON core.referral_rewards (organization_id, created_at DESC);

ALTER TABLE core.referral_rewards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS referral_rewards_org_select ON core.referral_rewards;
CREATE POLICY referral_rewards_org_select ON core.referral_rewards
  FOR SELECT TO authenticated
  USING (core.is_org_member(organization_id));

DROP POLICY IF EXISTS referral_rewards_org_write ON core.referral_rewards;
CREATE POLICY referral_rewards_org_write ON core.referral_rewards
  FOR ALL TO authenticated
  USING (core.is_org_member(organization_id))
  WITH CHECK (core.is_org_member(organization_id));

COMMIT;
