-- Remote version: 20270101103123
-- ROLLBACK: DROP FUNCTION IF EXISTS core.ensure_event_contest_for_event(UUID, UUID, TEXT, TEXT, NUMERIC, DATE, JSONB);

CREATE OR REPLACE FUNCTION core.ensure_event_contest_for_event(
  p_organization_id UUID,
  p_source_event_id UUID,
  p_venue_name TEXT DEFAULT NULL,
  p_event_category TEXT DEFAULT NULL,
  p_entry_fee NUMERIC DEFAULT NULL,
  p_registration_deadline DATE DEFAULT NULL,
  p_rubric_criteria JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_event core.events%ROWTYPE;
  v_row core.event_contests%ROWTYPE;
  v_category TEXT;
  v_venue TEXT;
  v_fee NUMERIC;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM core.events e
  WHERE e.id = p_source_event_id AND e.organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Source event not found in organization' USING ERRCODE = '22023';
  END IF;

  IF p_event_category IS NOT NULL THEN
    IF p_event_category NOT IN ('concert', 'contest', 'exhibition', 'tournament') THEN
      RAISE EXCEPTION 'Invalid event_category: %', p_event_category USING ERRCODE = '22023';
    END IF;
    v_category := p_event_category;
  ELSE
    v_category := CASE WHEN v_event.event_type = 'competition' THEN 'contest' ELSE 'concert' END;
  END IF;

  v_venue := COALESCE(
    NULLIF(TRIM(COALESCE(p_venue_name, '')), ''),
    NULLIF(TRIM(COALESCE(v_event.metadata->>'venue', '')), ''),
    NULLIF(TRIM(COALESCE(v_event.metadata->>'location', '')), ''),
    '미정'
  );

  v_fee := GREATEST(0, COALESCE(
    p_entry_fee,
    CASE WHEN jsonb_typeof(v_event.metadata->'participationFee') = 'number'
      THEN (v_event.metadata->>'participationFee')::numeric ELSE 0 END,
    0
  ));

  INSERT INTO core.event_contests (
    organization_id, source_event_id, title, event_category,
    event_date, venue_name, entry_fee, registration_deadline, rubric_criteria, status
  ) VALUES (
    p_organization_id, p_source_event_id, v_event.title, v_category,
    v_event.start_date, v_venue, v_fee, COALESCE(p_registration_deadline, v_event.start_date),
    COALESCE(p_rubric_criteria, '[]'::jsonb), 'open'
  )
  ON CONFLICT (organization_id, source_event_id) WHERE source_event_id IS NOT NULL
  DO NOTHING
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    SELECT * INTO v_row FROM core.event_contests c
    WHERE c.organization_id = p_organization_id AND c.source_event_id = p_source_event_id;
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.ensure_event_contest_for_event(UUID, UUID, TEXT, TEXT, NUMERIC, DATE, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.ensure_event_contest_for_event(UUID, UUID, TEXT, TEXT, NUMERIC, DATE, JSONB) TO authenticated;
