-- Remote version: 20270102022253
-- Phase C: Record event expense & atomic P&L closing snapshot RPCs

CREATE OR REPLACE FUNCTION core.record_dating_event_expense(
  p_organization_id UUID,
  p_event_id UUID,
  p_kind TEXT,
  p_amount NUMERIC,
  p_description TEXT,
  p_payment_method TEXT DEFAULT 'transfer'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_expense_id UUID;
  v_method core.payment_method;
  v_category TEXT;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = '22023';
  END IF;
  IF v_event.pnl_closed_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'PNL_ALREADY_CLOSED');
  END IF;
  IF COALESCE(p_amount, 0) <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_AMOUNT');
  END IF;
  v_method := CASE
    WHEN p_payment_method IN ('cash','card','transfer','online','other','local_currency','onsite_card')
      THEN p_payment_method::core.payment_method
    ELSE 'transfer'::core.payment_method
  END;
  v_category := CASE
    WHEN p_kind = 'venue_rental' THEN '제휴 라운지 대관료'
    WHEN p_kind = 'snack' THEN '행사 다과·음료비'
    ELSE '행사 기타 지출'
  END;
  INSERT INTO core.expenses (
    organization_id, expense_date, category, amount, payment_method, description, metadata
  ) VALUES (
    p_organization_id, CURRENT_DATE, v_category, p_amount, v_method,
    COALESCE(NULLIF(TRIM(p_description), ''), v_event.title || ' ' || v_category),
    jsonb_build_object('source_type', 'dating_event', 'event_id', p_event_id, 'expense_kind', COALESCE(p_kind, 'other'))
  ) RETURNING id INTO v_expense_id;
  RETURN jsonb_build_object('success', true, 'expense_id', v_expense_id);
END; $fn$;

REVOKE ALL ON FUNCTION core.record_dating_event_expense(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.record_dating_event_expense(UUID, UUID, TEXT, NUMERIC, TEXT, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION core.close_dating_event_pnl_atomic(
  p_organization_id UUID,
  p_event_id UUID
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_ledger_income NUMERIC;
  v_ledger_expense NUMERIC;
  v_net_profit NUMERIC;
  v_ledger_paid_count INTEGER;
  v_manual_paid_count INTEGER;
  v_unpaid_count INTEGER;
  v_snapshot JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = '22023';
  END IF;
  IF v_event.pnl_closed_at IS NOT NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'PNL_ALREADY_CLOSED', 'snapshot', v_event.pnl_snapshot);
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_ledger_income
  FROM core.income_entries
  WHERE organization_id = p_organization_id
    AND source_type = 'dating_event'
    AND metadata->>'event_id' = p_event_id::text;

  SELECT COALESCE(SUM(amount), 0) INTO v_ledger_expense
  FROM core.expenses
  WHERE organization_id = p_organization_id
    AND metadata->>'source_type' = 'dating_event'
    AND metadata->>'event_id' = p_event_id::text;

  SELECT
    COUNT(*) FILTER (WHERE ledger_income_id IS NOT NULL)::INTEGER,
    COUNT(*) FILTER (WHERE ledger_income_id IS NULL AND fee_paid_manual = true)::INTEGER,
    COUNT(*) FILTER (WHERE ledger_income_id IS NULL AND fee_paid_manual = false)::INTEGER
  INTO v_ledger_paid_count, v_manual_paid_count, v_unpaid_count
  FROM core.dating_applications
  WHERE organization_id = p_organization_id
    AND event_id = p_event_id
    AND status IN ('confirmed', 'checked_in');

  v_net_profit := v_ledger_income - v_ledger_expense;
  v_snapshot := jsonb_build_object(
    'event_id', p_event_id,
    'ledger_income', v_ledger_income,
    'ledger_expense', v_ledger_expense,
    'net_profit', v_net_profit,
    'ledger_paid_count', COALESCE(v_ledger_paid_count, 0),
    'manual_paid_count', COALESCE(v_manual_paid_count, 0),
    'unpaid_count', COALESCE(v_unpaid_count, 0),
    'closed_at', now(),
    'closed_by', auth.uid()
  );

  UPDATE core.dating_events
  SET pnl_closed_at = now(), pnl_snapshot = v_snapshot, updated_at = now()
  WHERE id = p_event_id AND organization_id = p_organization_id;

  RETURN jsonb_build_object('success', true, 'snapshot', v_snapshot);
END; $fn$;

REVOKE ALL ON FUNCTION core.close_dating_event_pnl_atomic(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.close_dating_event_pnl_atomic(UUID, UUID) TO authenticated;
