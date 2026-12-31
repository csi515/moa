-- moa-lint:strict
-- ============================================================================
-- Moa-v2 Scheduling: 당일/특정일 임시 수업 이동 및 맞교환 DB 영속화
-- ============================================================================

CREATE TABLE IF NOT EXISTS core.schedule_temporary_moves (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES core.organizations(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES core.customers(id) ON DELETE CASCADE,
  student_name TEXT NOT NULL,
  original_day TEXT NOT NULL CHECK (original_day IN ('월', '화', '수', '목', '금', '토', '일')),
  original_start_time TEXT NOT NULL CHECK (original_start_time ~ '^\d{2}:\d{2}$'),
  target_day TEXT NOT NULL CHECK (target_day IN ('월', '화', '수', '목', '금', '토', '일')),
  target_start_time TEXT NOT NULL CHECK (target_start_time ~ '^\d{2}:\d{2}$'),
  target_date DATE NOT NULL,
  week_start_date DATE NOT NULL,
  memo TEXT,
  is_swap BOOLEAN NOT NULL DEFAULT FALSE,
  handover_notes JSONB,
  from_teacher_name TEXT,
  target_teacher_name TEXT,
  shuttle_checked BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_schedule_temporary_moves_org_student_date
    UNIQUE (organization_id, student_id, target_date)
);

CREATE INDEX IF NOT EXISTS idx_schedule_temporary_moves_org_target_date
  ON core.schedule_temporary_moves (organization_id, target_date);

CREATE INDEX IF NOT EXISTS idx_schedule_temporary_moves_student_id
  ON core.schedule_temporary_moves (student_id);

CREATE INDEX IF NOT EXISTS idx_schedule_temporary_moves_created_by
  ON core.schedule_temporary_moves (created_by)
  WHERE created_by IS NOT NULL;

ALTER TABLE core.schedule_temporary_moves ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS schedule_temporary_moves_org_select ON core.schedule_temporary_moves;
CREATE POLICY schedule_temporary_moves_org_select ON core.schedule_temporary_moves
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS schedule_temporary_moves_org_insert ON core.schedule_temporary_moves;
CREATE POLICY schedule_temporary_moves_org_insert ON core.schedule_temporary_moves
  FOR INSERT TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS schedule_temporary_moves_org_update ON core.schedule_temporary_moves;
CREATE POLICY schedule_temporary_moves_org_update ON core.schedule_temporary_moves
  FOR UPDATE TO authenticated
  USING (core.is_org_staff_actor(organization_id))
  WITH CHECK (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS schedule_temporary_moves_org_delete ON core.schedule_temporary_moves;
CREATE POLICY schedule_temporary_moves_org_delete ON core.schedule_temporary_moves
  FOR DELETE TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE OR REPLACE FUNCTION core.upsert_schedule_temporary_move(
  p_organization_id UUID,
  p_student_id UUID,
  p_student_name TEXT,
  p_original_day TEXT,
  p_original_start_time TEXT,
  p_target_day TEXT,
  p_target_start_time TEXT,
  p_target_date DATE,
  p_week_start_date DATE DEFAULT NULL,
  p_memo TEXT DEFAULT NULL,
  p_is_swap BOOLEAN DEFAULT FALSE,
  p_handover_notes JSONB DEFAULT NULL,
  p_from_teacher_name TEXT DEFAULT NULL,
  p_target_teacher_name TEXT DEFAULT NULL,
  p_shuttle_checked BOOLEAN DEFAULT TRUE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row core.schedule_temporary_moves%ROWTYPE;
  v_week_start DATE := COALESCE(p_week_start_date, p_target_date);
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM core.customers c
    WHERE c.id = p_student_id
      AND c.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization' USING ERRCODE = '22023';
  END IF;

  -- 연쇄 이동(14:00 -> 15:00 -> 16:00) 시 기존 행의 최초 original_day/original_start_time 보존
  INSERT INTO core.schedule_temporary_moves (
    organization_id,
    student_id,
    student_name,
    original_day,
    original_start_time,
    target_day,
    target_start_time,
    target_date,
    week_start_date,
    memo,
    is_swap,
    handover_notes,
    from_teacher_name,
    target_teacher_name,
    shuttle_checked,
    created_by,
    updated_at
  ) VALUES (
    p_organization_id,
    p_student_id,
    TRIM(COALESCE(p_student_name, '')),
    p_original_day,
    p_original_start_time,
    p_target_day,
    p_target_start_time,
    p_target_date,
    v_week_start,
    NULLIF(TRIM(COALESCE(p_memo, '')), ''),
    COALESCE(p_is_swap, FALSE),
    p_handover_notes,
    NULLIF(TRIM(COALESCE(p_from_teacher_name, '')), ''),
    NULLIF(TRIM(COALESCE(p_target_teacher_name, '')), ''),
    COALESCE(p_shuttle_checked, TRUE),
    v_uid,
    NOW()
  )
  ON CONFLICT (organization_id, student_id, target_date)
  DO UPDATE SET
    student_name = EXCLUDED.student_name,
    target_day = EXCLUDED.target_day,
    target_start_time = EXCLUDED.target_start_time,
    week_start_date = EXCLUDED.week_start_date,
    memo = EXCLUDED.memo,
    is_swap = EXCLUDED.is_swap,
    handover_notes = COALESCE(EXCLUDED.handover_notes, core.schedule_temporary_moves.handover_notes),
    from_teacher_name = COALESCE(EXCLUDED.from_teacher_name, core.schedule_temporary_moves.from_teacher_name),
    target_teacher_name = COALESCE(EXCLUDED.target_teacher_name, core.schedule_temporary_moves.target_teacher_name),
    shuttle_checked = EXCLUDED.shuttle_checked,
    updated_at = NOW()
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION core.upsert_schedule_temporary_move(
  UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, DATE, TEXT, BOOLEAN, JSONB, TEXT, TEXT, BOOLEAN
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.upsert_schedule_temporary_move(
  UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, DATE, DATE, TEXT, BOOLEAN, JSONB, TEXT, TEXT, BOOLEAN
) TO authenticated;

CREATE OR REPLACE FUNCTION core.swap_schedule_temporary_moves(
  p_organization_id UUID,
  p_target_date DATE,
  p_student_a_id UUID,
  p_student_a_name TEXT,
  p_day_a TEXT,
  p_start_time_a TEXT,
  p_student_b_id UUID,
  p_student_b_name TEXT,
  p_day_b TEXT,
  p_start_time_b TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_row_a JSONB;
  v_row_b JSONB;
BEGIN
  IF v_uid IS NULL OR NOT core.is_org_staff_actor(p_organization_id) THEN
    RAISE EXCEPTION 'Forbidden: organization staff privilege required' USING ERRCODE = '42501';
  END IF;

  v_row_a := core.upsert_schedule_temporary_move(
    p_organization_id,
    p_student_a_id,
    p_student_a_name,
    p_day_a,
    p_start_time_a,
    p_day_b,
    p_start_time_b,
    p_target_date,
    p_target_date,
    p_student_b_name || ' 학생과 시간 맞교환',
    TRUE,
    NULL,
    NULL,
    NULL,
    TRUE
  );

  v_row_b := core.upsert_schedule_temporary_move(
    p_organization_id,
    p_student_b_id,
    p_student_b_name,
    p_day_b,
    p_start_time_b,
    p_day_a,
    p_start_time_a,
    p_target_date,
    p_target_date,
    p_student_a_name || ' 학생과 시간 맞교환',
    TRUE,
    NULL,
    NULL,
    NULL,
    TRUE
  );

  RETURN jsonb_build_object('record_a', v_row_a, 'record_b', v_row_b);
END;
$$;

REVOKE ALL ON FUNCTION core.swap_schedule_temporary_moves(
  UUID, DATE, UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.swap_schedule_temporary_moves(
  UUID, DATE, UUID, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT
) TO authenticated;
