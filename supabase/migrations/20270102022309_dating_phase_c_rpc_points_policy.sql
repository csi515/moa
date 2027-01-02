-- Remote version: 20270102022309
-- Phase C: Shared organization points policy settings RPC

CREATE OR REPLACE FUNCTION core.update_org_points_policy_settings(
  p_organization_id UUID,
  p_enabled BOOLEAN,
  p_earn_enabled BOOLEAN,
  p_earn_rate_percent NUMERIC
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_rate NUMERIC;
  v_enabled BOOLEAN;
  v_earn BOOLEAN;
  v_features JSONB;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  v_enabled := COALESCE(p_enabled, false);
  v_earn := v_enabled AND COALESCE(p_earn_enabled, false);
  v_rate := LEAST(100, GREATEST(0, ROUND(COALESCE(p_earn_rate_percent, 1), 1)));
  SELECT COALESCE(settings->'features', '{}'::jsonb) INTO v_features
  FROM core.organizations WHERE id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = '22023';
  END IF;
  UPDATE core.organizations
  SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
        'features', v_features || jsonb_build_object(
          'points', jsonb_build_object(
            'enabled', v_enabled,
            'earnEnabled', v_earn,
            'earnRatePercent', v_rate
          )
        )
      ),
      updated_at = now()
  WHERE id = p_organization_id;
  RETURN jsonb_build_object('enabled', v_enabled, 'earnEnabled', v_earn, 'earnRatePercent', v_rate);
END; $fn$;

REVOKE ALL ON FUNCTION core.update_org_points_policy_settings(UUID, BOOLEAN, BOOLEAN, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.update_org_points_policy_settings(UUID, BOOLEAN, BOOLEAN, NUMERIC) TO authenticated;
