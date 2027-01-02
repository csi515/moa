-- Remote version: 20270102022303
-- Phase C: Ensure quota check precedes voucher deduction + link NPS survey campaign RPC

CREATE OR REPLACE FUNCTION core.ensure_dating_event_nps_campaign(
  p_organization_id UUID,
  p_event_id UUID
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = core, public, auth AS $fn$
DECLARE
  v_event core.dating_events%ROWTYPE;
  v_campaign_id UUID;
BEGIN
  IF auth.uid() IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_event FROM core.dating_events
  WHERE id = p_event_id AND organization_id = p_organization_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = '22023';
  END IF;
  IF v_event.nps_campaign_id IS NOT NULL THEN
    RETURN jsonb_build_object('campaign_id', v_event.nps_campaign_id, 'created', false);
  END IF;
  INSERT INTO core.nps_survey_campaigns (
    organization_id, title, target_audience, description, status, started_at, survey_questions
  ) VALUES (
    p_organization_id,
    '[로테이션] ' || v_event.title || ' 만족도 설문',
    '파티 참가자',
    '진행, 제휴 라운지 분위기, 매칭 만족도 수집',
    'active',
    now(),
    '[{"id":"mc","label":"진행자(MC) 만족도"},{"id":"venue","label":"라운지 분위기·다과"},{"id":"matching","label":"매칭·대화 시간 구성"}]'::jsonb
  ) RETURNING id INTO v_campaign_id;
  UPDATE core.dating_events SET nps_campaign_id = v_campaign_id, updated_at = now()
  WHERE id = p_event_id AND organization_id = p_organization_id;
  RETURN jsonb_build_object('campaign_id', v_campaign_id, 'created', true);
END; $fn$;

REVOKE ALL ON FUNCTION core.ensure_dating_event_nps_campaign(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.ensure_dating_event_nps_campaign(UUID, UUID) TO authenticated;
