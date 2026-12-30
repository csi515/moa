-- moa-lint:strict
-- ============================================================================
-- Moa-v2 ERP: 학원·사업장 월별 장부 마감(Closing & Lock) DB 영속화 및 서버 잠금
-- ============================================================================

CREATE TABLE IF NOT EXISTS core.monthly_ledger_closings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  closing_month TEXT NOT NULL CHECK (closing_month ~ '^\d{4}-\d{2}$'),
  total_income NUMERIC(14, 0) NOT NULL DEFAULT 0,
  total_expense NUMERIC(14, 0) NOT NULL DEFAULT 0,
  net_profit NUMERIC(14, 0) NOT NULL DEFAULT 0,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_monthly_ledger_closings_org_month UNIQUE (organization_id, closing_month)
);

CREATE INDEX IF NOT EXISTS idx_monthly_ledger_closings_org_month
  ON core.monthly_ledger_closings (organization_id, closing_month DESC);

ALTER TABLE core.monthly_ledger_closings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS monthly_ledger_closings_org_select ON core.monthly_ledger_closings;
CREATE POLICY monthly_ledger_closings_org_select ON core.monthly_ledger_closings
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS monthly_ledger_closings_org_insert ON core.monthly_ledger_closings;
CREATE POLICY monthly_ledger_closings_org_insert ON core.monthly_ledger_closings
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_owner_or_admin(organization_id));

DROP POLICY IF EXISTS monthly_ledger_closings_org_update ON core.monthly_ledger_closings;
CREATE POLICY monthly_ledger_closings_org_update ON core.monthly_ledger_closings
  FOR UPDATE TO authenticated
  USING (core.is_org_owner_or_admin(organization_id) AND NOT is_locked)
  WITH CHECK (core.is_org_owner_or_admin(organization_id));

CREATE OR REPLACE FUNCTION core.close_monthly_ledger(
  p_organization_id UUID,
  p_closing_month TEXT,
  p_total_income NUMERIC,
  p_total_expense NUMERIC,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_income NUMERIC(14, 0) := COALESCE(p_total_income, 0);
  v_expense NUMERIC(14, 0) := COALESCE(p_total_expense, 0);
  v_row core.monthly_ledger_closings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_owner_or_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization admin privilege required' USING ERRCODE = '42501';
  END IF;

  IF p_closing_month IS NULL OR p_closing_month !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION '유효한 마감 월(YYYY-MM) 형식이 아닙니다.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_row
  FROM core.monthly_ledger_closings
  WHERE organization_id = p_organization_id
    AND closing_month = p_closing_month
  FOR UPDATE;

  IF FOUND AND v_row.is_locked THEN
    RAISE EXCEPTION '이미 마감 잠금된 월입니다.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO core.monthly_ledger_closings (
    organization_id,
    closing_month,
    total_income,
    total_expense,
    net_profit,
    is_locked,
    locked_at,
    locked_by,
    note,
    updated_at
  ) VALUES (
    p_organization_id,
    p_closing_month,
    v_income,
    v_expense,
    v_income - v_expense,
    TRUE,
    NOW(),
    v_uid,
    NULLIF(TRIM(COALESCE(p_note, '')), ''),
    NOW()
  )
  ON CONFLICT (organization_id, closing_month)
  DO UPDATE SET
    total_income = EXCLUDED.total_income,
    total_expense = EXCLUDED.total_expense,
    net_profit = EXCLUDED.net_profit,
    is_locked = TRUE,
    locked_at = NOW(),
    locked_by = v_uid,
    note = COALESCE(EXCLUDED.note, core.monthly_ledger_closings.note),
    updated_at = NOW()
  RETURNING * INTO v_row;

  INSERT INTO core.audit_logs (
    organization_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    after_data
  ) VALUES (
    p_organization_id,
    v_uid,
    'ledger_monthly_closed',
    'payment',
    v_row.id::text,
    jsonb_build_object(
      'closing_month', v_row.closing_month,
      'status', 'locked',
      'total_income', v_row.total_income,
      'total_expense', v_row.total_expense,
      'net_profit', v_row.net_profit
    )
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.close_monthly_ledger(UUID, TEXT, NUMERIC, NUMERIC, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.close_monthly_ledger(UUID, TEXT, NUMERIC, NUMERIC, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION core.reopen_monthly_ledger(
  p_organization_id UUID,
  p_closing_month TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row core.monthly_ledger_closings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_owner_or_admin(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization admin privilege required' USING ERRCODE = '42501';
  END IF;

  IF p_closing_month IS NULL OR p_closing_month !~ '^\d{4}-\d{2}$' THEN
    RAISE EXCEPTION '유효한 마감 월(YYYY-MM) 형식이 아닙니다.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_row
  FROM core.monthly_ledger_closings
  WHERE organization_id = p_organization_id
    AND closing_month = p_closing_month
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '해당 월의 마감 기록이 없습니다.' USING ERRCODE = 'P0002';
  END IF;

  UPDATE core.monthly_ledger_closings
  SET
    is_locked = FALSE,
    locked_at = NULL,
    locked_by = NULL,
    note = COALESCE(NULLIF(TRIM(COALESCE(p_reason, '')), ''), note),
    updated_at = NOW()
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  INSERT INTO core.audit_logs (
    organization_id,
    actor_user_id,
    action,
    entity_type,
    entity_id,
    after_data
  ) VALUES (
    p_organization_id,
    v_uid,
    'ledger_monthly_reopened',
    'payment',
    v_row.id::text,
    jsonb_build_object(
      'closing_month', v_row.closing_month,
      'status', 'reopened',
      'reason', NULLIF(TRIM(COALESCE(p_reason, '')), '')
    )
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.reopen_monthly_ledger(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.reopen_monthly_ledger(UUID, TEXT, TEXT) TO authenticated;
