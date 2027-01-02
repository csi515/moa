-- Remote version: 20270102025334
-- Phase D: Token-scoped public live state RPC (reads minimal projection table only)

CREATE OR REPLACE FUNCTION core.get_dating_event_live_state_public(p_access_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $fn$
DECLARE
  v_event_id UUID;
  v_state core.dating_event_live_states%ROWTYPE;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT event_id INTO v_event_id
  FROM core.dating_applications
  WHERE access_token = trim(p_access_token);
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TOKEN');
  END IF;
  SELECT * INTO v_state FROM core.dating_event_live_states WHERE event_id = v_event_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'LIVE_STATE_NOT_FOUND');
  END IF;
  RETURN jsonb_build_object(
    'success', true,
    'event_id', v_state.event_id,
    'status', v_state.status,
    'current_round', v_state.current_round,
    'round_ends_at', v_state.round_ends_at,
    'updated_at', v_state.updated_at
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.get_dating_event_live_state_public(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION core.get_dating_event_live_state_public(text) TO anon, authenticated;
