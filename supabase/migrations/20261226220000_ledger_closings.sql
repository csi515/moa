-- moa-lint:strict
-- ============================================================================
-- Moa-v2 ERP: 간이 장부·일일 시재 마감 DB 영속화 및 서버 기간 잠금
-- ============================================================================

CREATE TABLE IF NOT EXISTS core.ledger_closings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  closing_date DATE NOT NULL,
  opening_cash NUMERIC(14, 0) NOT NULL DEFAULT 0,
  counted_cash NUMERIC(14, 0) NOT NULL DEFAULT 0,
  variance_amount NUMERIC(14, 0) NOT NULL DEFAULT 0,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  entries JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ledger_closings_org_date UNIQUE (organization_id, closing_date)
);

CREATE INDEX IF NOT EXISTS idx_ledger_closings_org_date
  ON core.ledger_closings (organization_id, closing_date DESC);

ALTER TABLE core.ledger_closings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ledger_closings_org_select ON core.ledger_closings;
CREATE POLICY ledger_closings_org_select ON core.ledger_closings
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS ledger_closings_org_insert ON core.ledger_closings;
CREATE POLICY ledger_closings_org_insert ON core.ledger_closings
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS ledger_closings_org_update ON core.ledger_closings;
CREATE POLICY ledger_closings_org_update ON core.ledger_closings
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id) AND NOT is_locked)
  WITH CHECK (core.is_org_staff_actor(organization_id));

CREATE OR REPLACE FUNCTION core.upsert_ledger_closing_entries(
  p_organization_id UUID,
  p_closing_date DATE,
  p_opening_cash NUMERIC,
  p_entries JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row core.ledger_closings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM core.ledger_closings
  WHERE organization_id = p_organization_id
    AND closing_date = p_closing_date
  FOR UPDATE;

  IF FOUND AND v_row.is_locked THEN
    RAISE EXCEPTION '마감 잠금된 일자입니다.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO core.ledger_closings (
    organization_id,
    closing_date,
    opening_cash,
    entries,
    updated_at
  ) VALUES (
    p_organization_id,
    p_closing_date,
    COALESCE(p_opening_cash, 0),
    COALESCE(p_entries, '[]'::jsonb),
    NOW()
  )
  ON CONFLICT (organization_id, closing_date)
  DO UPDATE SET
    opening_cash = EXCLUDED.opening_cash,
    entries = EXCLUDED.entries,
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.upsert_ledger_closing_entries(UUID, DATE, NUMERIC, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.upsert_ledger_closing_entries(UUID, DATE, NUMERIC, JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION core.lock_ledger_closing(
  p_organization_id UUID,
  p_closing_date DATE,
  p_opening_cash NUMERIC,
  p_counted_cash NUMERIC,
  p_variance_amount NUMERIC,
  p_entries JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row core.ledger_closings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM core.ledger_closings
  WHERE organization_id = p_organization_id
    AND closing_date = p_closing_date
  FOR UPDATE;

  IF FOUND AND v_row.is_locked THEN
    RAISE EXCEPTION '이미 마감 잠금된 일자입니다.' USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO core.ledger_closings (
    organization_id,
    closing_date,
    opening_cash,
    counted_cash,
    variance_amount,
    is_locked,
    locked_at,
    locked_by,
    entries,
    updated_at
  ) VALUES (
    p_organization_id,
    p_closing_date,
    COALESCE(p_opening_cash, 0),
    COALESCE(p_counted_cash, 0),
    COALESCE(p_variance_amount, 0),
    TRUE,
    NOW(),
    v_uid,
    COALESCE(p_entries, '[]'::jsonb),
    NOW()
  )
  ON CONFLICT (organization_id, closing_date)
  DO UPDATE SET
    opening_cash = EXCLUDED.opening_cash,
    counted_cash = EXCLUDED.counted_cash,
    variance_amount = EXCLUDED.variance_amount,
    is_locked = TRUE,
    locked_at = NOW(),
    locked_by = v_uid,
    entries = COALESCE(p_entries, core.ledger_closings.entries),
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
    'ledger_daily_closed',
    'payment',
    v_row.id::text,
    jsonb_build_object('status', 'locked', 'amount', v_row.counted_cash)
  );

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.lock_ledger_closing(UUID, DATE, NUMERIC, NUMERIC, NUMERIC, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.lock_ledger_closing(UUID, DATE, NUMERIC, NUMERIC, NUMERIC, JSONB) TO authenticated;
