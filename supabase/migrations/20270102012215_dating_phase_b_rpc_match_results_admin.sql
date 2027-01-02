-- Remote version: 20270102012215
-- Phase B: Admin mutual match result summary RPC

CREATE OR REPLACE FUNCTION core.list_dating_match_results_admin(
  p_organization_id UUID,
  p_event_id UUID
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_total_votes INTEGER;
  v_rank_1 INTEGER;
  v_rank_2 INTEGER;
  v_rank_3 INTEGER;
  v_matches JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = '22023';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COUNT(*) FILTER (WHERE rank = 1)::INTEGER,
    COUNT(*) FILTER (WHERE rank = 2)::INTEGER,
    COUNT(*) FILTER (WHERE rank = 3)::INTEGER
  INTO v_total_votes, v_rank_1, v_rank_2, v_rank_3
  FROM core.dating_votes
  WHERE organization_id = p_organization_id AND event_id = p_event_id;

  SELECT COALESCE(jsonb_agg(row_json ORDER BY pair_key), '[]'::jsonb)
  INTO v_matches
  FROM (
    SELECT
      LEAST(v.voter_app_id::text, v.target_app_id::text) || ':' || GREATEST(v.voter_app_id::text, v.target_app_id::text) AS pair_key,
      jsonb_build_object(
        'pair_key', LEAST(v.voter_app_id::text, v.target_app_id::text) || ':' || GREATEST(v.voter_app_id::text, v.target_app_id::text),
        'app_a_id', a1.id,
        'app_a_name', c1.name,
        'app_a_seat', a1.seat_code,
        'app_a_gender', c1.gender,
        'app_a_rank', v.rank,
        'app_b_id', a2.id,
        'app_b_name', c2.name,
        'app_b_seat', a2.seat_code,
        'app_b_gender', c2.gender,
        'app_b_rank', v2.rank
      ) AS row_json
    FROM core.dating_votes v
    JOIN core.dating_votes v2
      ON v2.event_id = v.event_id
     AND v2.organization_id = v.organization_id
     AND v2.voter_app_id = v.target_app_id
     AND v2.target_app_id = v.voter_app_id
    JOIN core.dating_applications a1 ON a1.id = v.voter_app_id
    JOIN core.dating_customers c1 ON c1.id = a1.customer_id
    JOIN core.dating_applications a2 ON a2.id = v.target_app_id
    JOIN core.dating_customers c2 ON c2.id = a2.customer_id
    WHERE v.organization_id = p_organization_id
      AND v.event_id = p_event_id
      AND v.is_matched = true
      AND v.voter_app_id < v.target_app_id
  ) sub;

  RETURN jsonb_build_object(
    'event_id', p_event_id,
    'reveal_at', v_event.reveal_at,
    'is_revealed', now() >= v_event.reveal_at,
    'total_votes', COALESCE(v_total_votes, 0),
    'mutual_match_count', jsonb_array_length(v_matches),
    'rank_stats', jsonb_build_object(
      'rank_1', COALESCE(v_rank_1, 0),
      'rank_2', COALESCE(v_rank_2, 0),
      'rank_3', COALESCE(v_rank_3, 0)
    ),
    'matches', v_matches
  );
END; $fn$;

REVOKE ALL ON FUNCTION core.list_dating_match_results_admin(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.list_dating_match_results_admin(UUID, UUID) TO authenticated;
