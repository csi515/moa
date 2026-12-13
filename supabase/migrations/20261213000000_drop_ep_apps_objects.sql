-- EP_Apps 전용 기능(연구과제, 특허/IP, 익명 고충처리 등) 제거에 따른 DB 객체 정리
--
-- ⚠️ 되돌릴 수 없는 마이그레이션(DROP TABLE). 적용 전 반드시:
--   1) 새 프론트(EP_Apps 전용 Capability 25종 및 enterprisePresets 제거본)가 배포되어 있을 것
--   2) 필요 시 대상 테이블 백업(CSV/SQL)을 받아 둘 것
--
-- 유지(의도적으로 건드리지 않음):
--   - core.approval_templates, core.approval_requests, core.approval_steps (Moa shared_office 유지)
--   - core.quality_inspection_standards, core.quality_inspection_records (Moa auto_repair/craft_repair 유지)
--   - core.change_orders, core.change_order_evaluations (Moa auto_repair/craft_repair 유지)
--   - core.resource_types (범용 자원 카탈로그 유지)

BEGIN;

-- 1) Moa에서 유지되는 approval_workflow RPC에서 연구과제 게이트 동기화 호출 제거
CREATE OR REPLACE FUNCTION core.process_approval_step_atomic(
  p_request_id uuid,
  p_step_id uuid,
  p_action text,
  p_comment text DEFAULT NULL,
  p_signature_url text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, pg_temp, public
AS $$
DECLARE
  v_req core.approval_requests%ROWTYPE;
  v_step core.approval_steps%ROWTYPE;
  v_next_step core.approval_steps%ROWTYPE;
  v_caller_uid uuid;
  v_is_final boolean;
BEGIN
  v_caller_uid := auth.uid();

  SELECT * INTO v_req FROM core.approval_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPROVAL_REQUEST_NOT_FOUND');
  END IF;

  IF v_req.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_REQUEST_STATUS');
  END IF;

  SELECT * INTO v_step FROM core.approval_steps WHERE id = p_step_id AND request_id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPROVAL_STEP_NOT_FOUND');
  END IF;

  IF v_step.status != 'pending' THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_STEP_STATUS');
  END IF;

  IF p_action = 'approve' THEN
    UPDATE core.approval_steps
    SET status = 'approved',
        comment = p_comment,
        signature_url = p_signature_url,
        processed_at = now()
    WHERE id = p_step_id;

    SELECT * INTO v_next_step
    FROM core.approval_steps
    WHERE request_id = p_request_id AND step_order = v_step.step_order + 1;

    v_is_final := NOT FOUND;

    IF FOUND THEN
      UPDATE core.approval_steps SET status = 'pending' WHERE id = v_next_step.id;
      UPDATE core.approval_requests
      SET current_step_order = v_step.step_order + 1,
          updated_at = now()
      WHERE id = p_request_id;
    ELSE
      UPDATE core.approval_requests
      SET status = 'approved',
          final_approved_at = now(),
          updated_at = now()
      WHERE id = p_request_id;
    END IF;

    RETURN jsonb_build_object('success', true, 'action', 'approved', 'is_final', v_is_final);

  ELSIF p_action = 'reject' THEN
    UPDATE core.approval_steps
    SET status = 'rejected',
        comment = p_comment,
        processed_at = now()
    WHERE id = p_step_id;

    UPDATE core.approval_steps
    SET status = 'skipped'
    WHERE request_id = p_request_id AND step_order > v_step.step_order;

    UPDATE core.approval_requests
    SET status = 'rejected',
        rejected_at = now(),
        rejection_reason = p_comment,
        updated_at = now()
    WHERE id = p_request_id;

    RETURN jsonb_build_object('success', true, 'action', 'rejected');

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_ACTION');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION core.process_approval_step_atomic(uuid, uuid, text, text, text) TO authenticated;

-- 2) 연구과제 게이트 동기화/메트릭 RPC 제거
DROP FUNCTION IF EXISTS core.sync_research_gate_from_approval_request(uuid);
DROP FUNCTION IF EXISTS core.recompute_research_project_gate_metrics(uuid);

-- 3) EP_Apps 전용 테이블 제거 (자식 -> 부모 순서, CASCADE 미사용)
DROP TABLE IF EXISTS core.research_project_gates;
DROP TABLE IF EXISTS core.research_project_deliverables;
DROP TABLE IF EXISTS core.research_project_members;
DROP TABLE IF EXISTS core.research_projects;
DROP TABLE IF EXISTS core.project_categories;
DROP FUNCTION IF EXISTS core.ensure_default_project_categories(uuid);

DROP TABLE IF EXISTS core.patents;
DROP TABLE IF EXISTS core.anonymous_grievances;

COMMIT;
