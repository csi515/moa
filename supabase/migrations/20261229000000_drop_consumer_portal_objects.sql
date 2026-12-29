-- =============================================================================
-- 소비자(학부모·수강생) 포털 로그인 및 셀프서비스 DB 객체 완전 제거 마이그레이션
-- =============================================================================
-- 원칙:
--   1. 모든 DROP 문은 IF EXISTS 사용 (재실행 안전)
--   2. CASCADE 금지 (유지 테이블·함수의 의존 정책을 선행 정리한 뒤 안전 삭제)
--   3. 유지 테이블/RPC 보존:
--      - core.customer_join_requests / core.submit_public_consultation / approve_customer_join_request / reject_customer_join_request
--      - core.parent_student_links / core.replace_org_parent_student_links
--      - core.customers / core.students / core.student_enrollments / core.is_my_customer
--      - core.check_rate_limit / core.delete_my_account / core.get_push_tokens_for_customer
-- =============================================================================

-- 1. 유지 테이블의 트리거 선행 제거 (소비자 동기화 트리거)
DROP TRIGGER IF EXISTS trg_sync_customer_to_global ON core.customers;
DROP TRIGGER IF EXISTS trg_sync_parent_link_to_guardian ON core.parent_student_links;
DROP TRIGGER IF EXISTS trg_guardian_link_tokens_enforce_limits ON core.guardian_link_tokens;
DROP TRIGGER IF EXISTS trg_parent_student_guardians_limit ON core.parent_student_guardians;

-- 2. 유지 테이블의 RLS 정책에서 소비자 포털 함수/테이블 참조 제거
-- 2a. piano schema
DROP POLICY IF EXISTS curriculum_progress_select ON piano.student_curriculum_progress;
CREATE POLICY curriculum_progress_select ON piano.student_curriculum_progress
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS weekly_assignments_parent_update ON piano.weekly_assignments;
DROP POLICY IF EXISTS weekly_assignments_select ON piano.weekly_assignments;
CREATE POLICY weekly_assignments_select ON piano.weekly_assignments
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS assignment_items_parent_update ON piano.assignment_items;
DROP POLICY IF EXISTS assignment_items_select ON piano.assignment_items;
CREATE POLICY assignment_items_select ON piano.assignment_items
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR EXISTS (
      SELECT 1 FROM piano.weekly_assignments wa
      WHERE wa.id = assignment_id
        AND core.rls_staff_or_admin(wa.organization_id, core.staff_owns_customer(wa.organization_id, wa.customer_id))
    )
  );

DROP POLICY IF EXISTS achievements_select ON piano.achievements;
CREATE POLICY achievements_select ON piano.achievements
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS learning_reports_select ON piano.learning_reports;
CREATE POLICY learning_reports_select ON piano.learning_reports
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS piano_lesson_records_select ON piano.lesson_records;
CREATE POLICY piano_lesson_records_select ON piano.lesson_records
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(
      organization_id,
      staff_id = core.get_my_staff_id(organization_id)
      OR core.staff_owns_customer(organization_id, customer_id)
    )
  );

DROP POLICY IF EXISTS piano_attendance_select ON piano.attendance;
CREATE POLICY piano_attendance_select ON piano.attendance
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS piano_practice_records_select ON piano.practice_records;
CREATE POLICY piano_practice_records_select ON piano.practice_records
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS piano_textbook_sales_select ON piano.textbook_sales;
CREATE POLICY piano_textbook_sales_select ON piano.textbook_sales
  FOR SELECT TO authenticated
  USING (core.is_org_admin(organization_id));

DROP POLICY IF EXISTS piano_textbook_payments_select ON piano.textbook_payments;
CREATE POLICY piano_textbook_payments_select ON piano.textbook_payments
  FOR SELECT TO authenticated
  USING (core.is_org_admin(organization_id));

DROP POLICY IF EXISTS song_progress_select ON piano.song_progress;
CREATE POLICY song_progress_select ON piano.song_progress
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS song_progress_insert ON piano.song_progress;
CREATE POLICY song_progress_insert ON piano.song_progress
  FOR INSERT TO authenticated
  WITH CHECK (
    (status = 'PENDING' AND (core.is_my_customer(organization_id, customer_id) OR core.is_org_staff_actor(organization_id)))
    OR (status = 'APPROVED' AND core.is_org_staff_actor(organization_id))
  );

-- 2b. bath schema
DROP POLICY IF EXISTS bath_visits_select ON bath.visits;
CREATE POLICY bath_visits_select ON bath.visits
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS bath_bookings_select ON bath.bookings;
CREATE POLICY bath_bookings_select ON bath.bookings
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

-- 2c. core attendance / customers / schedules / notifications / students / care / billing
DROP POLICY IF EXISTS attendance_sessions_select ON core.attendance_sessions;
CREATE POLICY attendance_sessions_select ON core.attendance_sessions
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS customers_select ON core.customers;
CREATE POLICY customers_select ON core.customers
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, id))
  );

DROP POLICY IF EXISTS customer_contacts_select ON core.customer_contacts;
CREATE POLICY customer_contacts_select ON core.customer_contacts
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS schedules_select ON core.schedules;
CREATE POLICY schedules_select ON core.schedules
  FOR SELECT TO authenticated
  USING (
    core.rls_staff_or_admin(
      organization_id,
      staff_id = core.get_my_staff_id(organization_id)
      OR (customer_id IS NOT NULL AND core.staff_owns_customer(organization_id, customer_id))
    )
  );

DROP POLICY IF EXISTS care_journals_select ON core.care_journals;
CREATE POLICY care_journals_select ON core.care_journals
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS medication_requests_parent_insert ON core.medication_requests;
DROP POLICY IF EXISTS medication_requests_parent_update ON core.medication_requests;
DROP POLICY IF EXISTS medication_requests_select ON core.medication_requests;
CREATE POLICY medication_requests_select ON core.medication_requests
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS care_child_records_select ON core.care_child_records;
CREATE POLICY care_child_records_select ON core.care_child_records
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS care_incidents_select ON core.care_incidents;
CREATE POLICY care_incidents_select ON core.care_incidents
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS care_pickup_logs_select ON core.care_pickup_logs;
CREATE POLICY care_pickup_logs_select ON core.care_pickup_logs
  FOR SELECT TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS notifications_select ON core.notifications;
CREATE POLICY notifications_select ON core.notifications
  FOR SELECT TO authenticated
  USING (core.is_org_admin(organization_id));

DROP POLICY IF EXISTS students_guardian_select ON core.students;
CREATE POLICY students_org_admin_select ON core.students
  FOR SELECT TO authenticated
  USING (core.is_student_org_admin(students.id));

DROP POLICY IF EXISTS student_enrollments_parent_select ON core.student_enrollments;
DROP POLICY IF EXISTS student_enrollments_select_scoped ON core.student_enrollments;
CREATE POLICY student_enrollments_select_scoped ON core.student_enrollments
  FOR SELECT TO authenticated
  USING (core.is_org_staff_actor(organization_id));

DROP POLICY IF EXISTS parent_student_links_parent_select ON core.parent_student_links;
CREATE POLICY parent_student_links_org_select ON core.parent_student_links
  FOR SELECT TO authenticated
  USING (core.is_org_admin(organization_id) OR core.is_org_member(organization_id));

DROP POLICY IF EXISTS session_passes_select_scoped ON core.session_passes;
CREATE POLICY session_passes_select_scoped ON core.session_passes
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS customer_sessions_select ON core.customer_sessions;
CREATE POLICY customer_sessions_select ON core.customer_sessions
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS waitlist_entries_select ON core.waitlist_entries;
CREATE POLICY waitlist_entries_select ON core.waitlist_entries
  FOR SELECT TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS passes_customer_select ON core.passes;
CREATE POLICY passes_customer_select ON core.passes
  FOR SELECT TO authenticated
  USING (
    customer_id IS NOT NULL
    AND core.is_my_customer(tenant_id, customer_id)
  );

DROP POLICY IF EXISTS lockers_select ON core.lockers;
CREATE POLICY lockers_select ON core.lockers
  FOR SELECT TO authenticated
  USING (
    core.is_org_member(tenant_id)
    OR (assigned_customer_id IS NOT NULL AND core.is_my_customer(tenant_id, assigned_customer_id))
  );

DROP POLICY IF EXISTS payments_select ON core.payments;
CREATE POLICY payments_select ON core.payments
  FOR SELECT TO authenticated
  USING (
    core.has_valid_owner_token(organization_id)
    OR (
      core.has_valid_staff_token(organization_id)
      AND (
        core.member_has_org_permission(organization_id, 'finance.read')
        OR core.member_has_org_permission(organization_id, 'billing_invoices')
      )
    )
    OR EXISTS (
      SELECT 1 FROM core.customers c
      WHERE c.id = payments.customer_id
        AND c.organization_id = payments.organization_id
        AND (c.user_id = (SELECT auth.uid()) OR c.auth_user_id = (SELECT auth.uid()))
    )
  );

DROP POLICY IF EXISTS payments_dynamic_finance_rbac_select ON core.payments;
CREATE POLICY payments_dynamic_finance_rbac_select ON core.payments
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    core.is_org_owner(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.is_my_customer(organization_id, customer_id)
  );

DROP POLICY IF EXISTS payments_dynamic_finance_rbac_write ON core.payments;
CREATE POLICY payments_dynamic_finance_rbac_write ON core.payments
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.is_my_customer(organization_id, customer_id)
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.member_has_org_permission(organization_id, 'sales.create')
  );

DROP POLICY IF EXISTS payment_transactions_select ON core.payment_transactions;
CREATE POLICY payment_transactions_select ON core.payment_transactions
  FOR SELECT TO authenticated
  USING (
    core.has_valid_staff_token(organization_id)
    OR EXISTS (
      SELECT 1 FROM core.payments p
      WHERE p.id = payment_id
        AND p.organization_id = payment_transactions.organization_id
        AND EXISTS (
          SELECT 1 FROM core.customers c
          WHERE c.id = p.customer_id
            AND c.organization_id = p.organization_id
            AND c.user_id = (SELECT auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS core_sales_select ON core.sales;
CREATE POLICY core_sales_select ON core.sales
  FOR SELECT TO authenticated
  USING (
    core.has_valid_owner_token(organization_id)
    OR (
      core.has_valid_staff_token(organization_id)
      AND (
        core.member_has_org_permission(organization_id, 'finance.read')
        OR core.member_has_org_permission(organization_id, 'billing_invoices')
        OR core.member_has_org_permission(organization_id, 'sales.read')
        OR core.member_has_org_permission(organization_id, 'sales')
      )
    )
    OR (customer_id IS NOT NULL AND core.is_my_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS sales_dynamic_finance_rbac_select ON core.sales;
CREATE POLICY sales_dynamic_finance_rbac_select ON core.sales
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    core.is_org_owner(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'billing_invoices')
    OR core.member_has_org_permission(organization_id, 'sales.read')
    OR core.member_has_org_permission(organization_id, 'sales')
    OR (customer_id IS NOT NULL AND core.is_my_customer(organization_id, customer_id))
  );

DROP POLICY IF EXISTS sales_dynamic_finance_rbac_write ON core.sales;
CREATE POLICY sales_dynamic_finance_rbac_write ON core.sales
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'finance.read')
    OR core.member_has_org_permission(organization_id, 'sales.read')
    OR (customer_id IS NOT NULL AND core.is_my_customer(organization_id, customer_id))
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR core.member_has_org_permission(organization_id, 'sales.create')
    OR core.member_has_org_permission(organization_id, 'finance.read')
  );

DROP POLICY IF EXISTS core_sale_items_select ON core.sale_items;
CREATE POLICY core_sale_items_select ON core.sale_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM core.sales s
      WHERE s.id = sale_id
        AND (
          core.has_valid_staff_token(s.organization_id)
          OR (s.customer_id IS NOT NULL AND core.is_my_customer(s.organization_id, s.customer_id))
        )
    )
  );

DROP POLICY IF EXISTS core_sale_returns_select ON core.sale_returns;
CREATE POLICY core_sale_returns_select ON core.sale_returns
  FOR SELECT TO authenticated
  USING (
    core.has_valid_staff_token(organization_id)
    OR EXISTS (
      SELECT 1 FROM core.sales s
      WHERE s.id = sale_id
        AND s.organization_id = core.sale_returns.organization_id
        AND s.customer_id IS NOT NULL
        AND core.is_my_customer(s.organization_id, s.customer_id)
    )
  );

DROP POLICY IF EXISTS core_sale_return_items_select ON core.sale_return_items;
CREATE POLICY core_sale_return_items_select ON core.sale_return_items
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM core.sale_returns r
      JOIN core.sales s ON s.id = r.sale_id
      WHERE r.id = sale_return_id
        AND (
          core.is_org_staff_actor(r.organization_id)
          OR (s.customer_id IS NOT NULL AND core.is_my_customer(s.organization_id, s.customer_id))
        )
    )
  );

-- 2d. 유지 함수에서 소비자 테이블·함수 참조 제거 (NO CASCADE 안전성 및 런타임 정합성 확보)
CREATE OR REPLACE FUNCTION core.check_rate_limit(p_user_id uuid, p_limit_type text)
 RETURNS json
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'core', 'public'
AS $function$
DECLARE
  v_config RECORD;
  v_last_action TIMESTAMPTZ;
  v_action_count INTEGER;
  v_window_start TIMESTAMPTZ;
  v_is_allowed BOOLEAN;
  v_retry_after INTEGER;
BEGIN
  SELECT * INTO v_config
  FROM core.rate_limit_configs
  WHERE limit_type = p_limit_type AND is_active = true;

  IF NOT FOUND THEN
    RETURN json_build_object(
      'allowed', true,
      'limit_type', p_limit_type,
      'reason', 'no_limit_configured'
    );
  END IF;

  v_window_start := now() - (v_config.window_seconds || ' seconds')::interval;

  IF p_limit_type LIKE 'org_creation%' THEN
    SELECT last_org_created_at INTO v_last_action
    FROM core.profiles
    WHERE id = p_user_id;

    SELECT COUNT(*) INTO v_action_count
    FROM core.organizations
    WHERE id IN (
      SELECT organization_id
      FROM core.organization_members
      WHERE user_id = p_user_id AND role = 'owner'
    )
    AND created_at > v_window_start;
  ELSIF p_limit_type LIKE 'join_request%' THEN
    SELECT COUNT(*) INTO v_action_count
    FROM core.customer_join_requests
    WHERE applicant_user_id = p_user_id
      AND created_at > v_window_start;
  ELSE
    v_action_count := 0;
  END IF;

  v_is_allowed := v_action_count < v_config.max_requests;

  IF NOT v_is_allowed AND v_last_action IS NOT NULL THEN
    v_retry_after := EXTRACT(EPOCH FROM (v_last_action + (v_config.window_seconds || ' seconds')::interval - now()))::INTEGER;
  ELSE
    v_retry_after := 0;
  END IF;

  RETURN json_build_object(
    'allowed', v_is_allowed,
    'limit_type', p_limit_type,
    'current_count', v_action_count,
    'max_requests', v_config.max_requests,
    'window_seconds', v_config.window_seconds,
    'retry_after', GREATEST(v_retry_after, 0)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION core.delete_my_account()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public, auth
AS $$
DECLARE
  v_uid UUID;
  v_owner_orgs INT;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT COUNT(*)::INT INTO v_owner_orgs
  FROM core.organization_members
  WHERE user_id = v_uid
    AND role = 'owner'
    AND is_active = true;

  IF v_owner_orgs > 0 THEN
    RAISE EXCEPTION '원장(owner) 계정은 학원 소유권 이전 또는 학원 삭제 후 탈퇴할 수 있습니다. 고객센터에 문의해 주세요.';
  END IF;

  UPDATE core.staff SET user_id = NULL, updated_at = now() WHERE user_id = v_uid;
  UPDATE core.customers SET user_id = NULL, updated_at = now() WHERE user_id = v_uid;

  DELETE FROM core.organization_members WHERE user_id = v_uid;
  DELETE FROM auth.users WHERE id = v_uid;

  RETURN jsonb_build_object('deleted', true, 'user_id', v_uid);
END;
$$;

CREATE OR REPLACE FUNCTION core.get_push_tokens_for_customer(
  p_organization_id UUID,
  p_customer_id UUID
)
RETURNS TABLE (token TEXT, platform TEXT, user_id UUID)
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = core, public
AS $$
  SELECT DISTINCT pdt.token, pdt.platform, pdt.user_id
  FROM core.push_device_tokens pdt
  JOIN core.customers c ON c.user_id = pdt.user_id
  WHERE c.organization_id = p_organization_id
    AND c.id = p_customer_id
    AND pdt.user_id IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION core.update_customer_phone_atomic(p_new_phone_e164 TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_norm_phone TEXT := btrim(COALESCE(p_new_phone_e164, ''));
  v_cust RECORD;
  v_count INT := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF v_norm_phone = '' THEN
    RAISE EXCEPTION 'Valid phone number is required';
  END IF;

  FOR v_cust IN
    SELECT id, organization_id, phone, phone_e164
    FROM core.customers
    WHERE auth_user_id = v_uid OR user_id = v_uid
    FOR UPDATE
  LOOP
    INSERT INTO core.customer_phone_history (
      customer_id,
      organization_id,
      old_phone,
      new_phone,
      changed_by,
      change_reason
    ) VALUES (
      v_cust.id,
      v_cust.organization_id,
      COALESCE(v_cust.phone_e164, v_cust.phone),
      v_norm_phone,
      v_uid,
      'PROFILE_UPDATE'
    );

    UPDATE core.customers
    SET phone_e164 = v_norm_phone,
        phone = v_norm_phone,
        updated_at = now()
    WHERE id = v_cust.id;

    v_count := v_count + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'updated_customers_count', v_count,
    'new_phone_e164', v_norm_phone
  );
END;
$$;

CREATE OR REPLACE FUNCTION core.request_payment_cash_receipt(p_payment_id UUID)
RETURNS core.payments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_row core.payments;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_row
  FROM core.payments
  WHERE id = p_payment_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.customers c
    WHERE c.id = v_row.customer_id
      AND c.organization_id = v_row.organization_id
      AND c.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  UPDATE core.payments
  SET
    metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object('cashReceiptRequested', true),
    updated_at = now()
  WHERE id = p_payment_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION core.join_waitlist(
  p_organization_id UUID,
  p_target_type TEXT,
  p_target_id TEXT,
  p_customer_id UUID,
  p_schedule_id UUID DEFAULT NULL,
  p_requested_time TIMESTAMPTZ DEFAULT NULL,
  p_booking_id UUID DEFAULT NULL,
  p_reservation_id UUID DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_type TEXT;
  v_target TEXT;
  v_requested TIMESTAMPTZ;
  v_existing core.waitlist_entries%ROWTYPE;
  v_created core.waitlist_entries%ROWTYPE;
  v_position INT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  v_type := lower(btrim(COALESCE(p_target_type, '')));
  v_target := btrim(COALESCE(p_target_id, ''));
  IF v_type = '' OR v_target = '' THEN
    RAISE EXCEPTION 'Invalid waitlist target';
  END IF;
  IF NOT (
    core.is_org_staff_actor(p_organization_id)
    OR core.is_my_customer(p_organization_id, p_customer_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM core.customers c
    WHERE c.id = p_customer_id AND c.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization';
  END IF;

  v_requested := p_requested_time;
  IF p_schedule_id IS NOT NULL THEN
    SELECT starts_at INTO v_requested
    FROM core.schedules
    WHERE id = p_schedule_id AND organization_id = p_organization_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Schedule not found in organization';
    END IF;
    v_requested := COALESCE(p_requested_time, v_requested);
  END IF;
  IF p_schedule_id IS NULL AND v_requested IS NULL THEN
    RAISE EXCEPTION 'Schedule or requested time is required';
  END IF;
  IF p_reservation_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM core.room_reservations rr
    WHERE rr.id = p_reservation_id AND rr.organization_id = p_organization_id
  ) THEN
    RAISE EXCEPTION 'Reservation not found in organization';
  END IF;

  PERFORM core.waitlist_lock_queue(p_organization_id, v_type, v_target);

  SELECT * INTO v_existing
  FROM core.waitlist_entries
  WHERE organization_id = p_organization_id
    AND target_type = v_type
    AND target_id = v_target
    AND customer_id = p_customer_id
    AND status IN ('waiting', 'notified')
  FOR UPDATE;
  IF FOUND THEN
    RETURN core.waitlist_payload(v_existing, 'idempotent');
  END IF;

  SELECT COALESCE(MAX(position), 0) + 1 INTO v_position
  FROM core.waitlist_entries
  WHERE organization_id = p_organization_id
    AND target_type = v_type
    AND target_id = v_target
    AND status IN ('waiting', 'notified');

  INSERT INTO core.waitlist_entries (
    organization_id, target_type, target_id, customer_id,
    schedule_id, requested_time, status, position,
    booking_id, reservation_id, metadata
  ) VALUES (
    p_organization_id, v_type, v_target, p_customer_id,
    p_schedule_id, v_requested, 'waiting', v_position,
    p_booking_id, p_reservation_id, COALESCE(p_metadata, '{}'::jsonb)
  )
  RETURNING * INTO v_created;

  RETURN core.waitlist_payload(v_created, 'created');
END;
$$;

CREATE OR REPLACE FUNCTION core.cancel_waitlist(
  p_organization_id UUID,
  p_entry_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, public
AS $$
DECLARE
  v_row core.waitlist_entries%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT * INTO v_row FROM core.waitlist_entries WHERE id = p_entry_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Waitlist entry not found';
  END IF;
  IF v_row.organization_id IS DISTINCT FROM p_organization_id THEN
    RAISE EXCEPTION 'Organization mismatch';
  END IF;
  IF NOT (
    core.is_org_staff_actor(p_organization_id)
    OR core.is_my_customer(p_organization_id, v_row.customer_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;
  IF v_row.status = 'cancelled' THEN
    RETURN core.waitlist_payload(v_row, 'idempotent');
  END IF;
  IF v_row.status NOT IN ('waiting', 'notified') THEN
    RAISE EXCEPTION 'Waitlist entry is not cancellable';
  END IF;

  PERFORM core.waitlist_lock_queue(p_organization_id, v_row.target_type, v_row.target_id);

  UPDATE core.waitlist_entries
  SET status = 'cancelled', cancelled_at = now(), updated_at = now()
  WHERE id = v_row.id AND organization_id = p_organization_id
  RETURNING * INTO v_row;

  PERFORM core.resequence_waitlist(p_organization_id, v_row.target_type, v_row.target_id);
  RETURN core.waitlist_payload(v_row, 'cancelled');
END;
$$;

CREATE OR REPLACE FUNCTION piano.request_song_completion(
  p_org_id UUID,
  p_customer_id UUID,
  p_book_name TEXT,
  p_song_title TEXT,
  p_memo TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = piano, core, public
AS $$
DECLARE
  v_id UUID;
  v_book TEXT;
  v_title TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  v_book := NULLIF(trim(p_book_name), '');
  v_title := NULLIF(trim(p_song_title), '');
  IF v_book IS NULL OR v_title IS NULL THEN
    RAISE EXCEPTION 'book_name and song_title are required';
  END IF;
  IF char_length(v_book) > 50 OR char_length(v_title) > 100 THEN
    RAISE EXCEPTION 'book_name or song_title too long';
  END IF;

  IF NOT (
    core.is_my_customer(p_org_id, p_customer_id)
    OR core.is_org_staff_actor(p_org_id)
  ) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM core.customers c
    WHERE c.id = p_customer_id AND c.organization_id = p_org_id
  ) THEN
    RAISE EXCEPTION 'Customer not found in organization';
  END IF;

  IF EXISTS (
    SELECT 1 FROM piano.song_progress sp
    WHERE sp.organization_id = p_org_id
      AND sp.customer_id = p_customer_id
      AND sp.book_name = v_book
      AND sp.song_title = v_title
      AND sp.status = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'Already pending for this song';
  END IF;

  INSERT INTO piano.song_progress (
    organization_id, customer_id, book_name, song_title, status, memo
  ) VALUES (
    p_org_id, p_customer_id, v_book, v_title, 'PENDING',
    NULLIF(trim(COALESCE(p_memo, '')), '')
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

-- 3. 소비자 포털 전용 테이블 8종 제거 (자식 -> 부모 순서, NO CASCADE — 테이블에 붙은 정책/트리거/기본값 선행 해제)
DROP TABLE IF EXISTS core.academy_data_sharing_consents;
DROP TABLE IF EXISTS core.guardian_enrollment_requests;
DROP TABLE IF EXISTS core.guardian_link_attempts;
DROP TABLE IF EXISTS core.guardian_link_tokens;
DROP TABLE IF EXISTS core.parent_invitations;
DROP TABLE IF EXISTS core.parent_student_guardians;
DROP TABLE IF EXISTS core.org_parent_profiles;
DROP TABLE IF EXISTS core.parents;

-- 4. 소비자 포털 RPC / 트리거 함수 제거 (의존 순서: 상위 -> 하위, NO CASCADE)
DROP FUNCTION IF EXISTS public.claim_store_token(TEXT);
DROP FUNCTION IF EXISTS public.claim_store_token_v2(TEXT);
DROP FUNCTION IF EXISTS public.consume_customer_qr(TEXT, UUID);

DROP FUNCTION IF EXISTS core.claim_store_token(TEXT);
DROP FUNCTION IF EXISTS core.claim_store_token_v2(TEXT);
DROP FUNCTION IF EXISTS core.consume_customer_qr(TEXT, UUID);
DROP FUNCTION IF EXISTS core.cancel_booking_as_parent(UUID, UUID);
DROP FUNCTION IF EXISTS core.get_my_student_portal_context();
DROP FUNCTION IF EXISTS core.submit_customer_join_request(UUID, TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS core.cancel_my_customer_join_request(UUID);
DROP FUNCTION IF EXISTS core.list_my_customer_join_requests();
DROP FUNCTION IF EXISTS core.search_organizations_for_enrollment(TEXT, INT);
DROP FUNCTION IF EXISTS core.find_organization_by_public_code(TEXT);
DROP FUNCTION IF EXISTS core.request_guardian_enrollment(UUID, UUID, JSONB, TEXT);
DROP FUNCTION IF EXISTS core.approve_guardian_enrollment(UUID);
DROP FUNCTION IF EXISTS core.reject_guardian_enrollment(UUID, TEXT);
DROP FUNCTION IF EXISTS core.cancel_guardian_enrollment_request(UUID);
DROP FUNCTION IF EXISTS core.get_my_enrollment_requests();
DROP FUNCTION IF EXISTS core.get_org_enrollment_requests(UUID, core.enrollment_request_status);
DROP FUNCTION IF EXISTS core.unlink_parent_enrollment(UUID);
DROP FUNCTION IF EXISTS core.staff_unlink_parent_enrollment(UUID, UUID);
DROP FUNCTION IF EXISTS core.parent_set_child_check_in_pin(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS core.parent_clear_child_check_in_pin(UUID, UUID);
DROP FUNCTION IF EXISTS core.parent_generate_child_check_in_pin(UUID, UUID);
DROP FUNCTION IF EXISTS core.parent_register_child(TEXT, DATE, core.guardian_relationship, BOOLEAN);
DROP FUNCTION IF EXISTS core.parent_register_child(TEXT, DATE, core.guardian_relationship, BOOLEAN, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS core.parent_update_child(UUID, TEXT, DATE, core.guardian_relationship, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS core.update_my_parent_phone(TEXT);
DROP FUNCTION IF EXISTS core.merge_parent_created_student_if_duplicate(UUID, UUID);
DROP FUNCTION IF EXISTS core.get_my_parent_portal_tree();
DROP FUNCTION IF EXISTS core.ensure_global_parent_profile();
DROP FUNCTION IF EXISTS core.ensure_org_parent_customer(UUID, UUID);
DROP FUNCTION IF EXISTS core.invite_parent_member(UUID, UUID, TEXT);
DROP FUNCTION IF EXISTS core.connect_parent_on_login();
DROP FUNCTION IF EXISTS core.revoke_parent_invitation(UUID, UUID);
DROP FUNCTION IF EXISTS core.get_parent_account_statuses(UUID);
DROP FUNCTION IF EXISTS core.get_parent_invite_email_context(TEXT[]);
DROP FUNCTION IF EXISTS core.create_guardian_link_token(UUID, UUID, INT, INT);
DROP FUNCTION IF EXISTS core.create_parent_invite_link_tokens(UUID, UUID);
DROP FUNCTION IF EXISTS core.list_guardian_link_tokens(UUID);
DROP FUNCTION IF EXISTS core.revoke_guardian_link_token(UUID, UUID);
DROP FUNCTION IF EXISTS core.preview_guardian_link_token(TEXT);
DROP FUNCTION IF EXISTS core.redeem_guardian_link_token(TEXT);
DROP FUNCTION IF EXISTS core.redeem_guardian_link_token(TEXT, JSONB);
DROP FUNCTION IF EXISTS core.sync_org_parent_student_bridge(UUID);
DROP FUNCTION IF EXISTS core.sync_guardians_for_parent_org(UUID, UUID);
DROP FUNCTION IF EXISTS core.sync_org_parent_student_links_reverse(UUID);
DROP FUNCTION IF EXISTS core.sync_parent_student_links_for_parent_org(UUID, UUID);
DROP FUNCTION IF EXISTS core.sync_customer_to_global_models();
DROP FUNCTION IF EXISTS core.sync_parent_link_to_guardian();
DROP FUNCTION IF EXISTS core.write_guardian_link_audit(UUID, TEXT, TEXT, JSONB);
DROP FUNCTION IF EXISTS core.log_guardian_link_attempt(UUID, TEXT, TEXT, BOOLEAN, TEXT, UUID);
DROP FUNCTION IF EXISTS core.guardian_link_rate_guard(UUID, TEXT);
DROP FUNCTION IF EXISTS core.enforce_guardian_link_token_limits();
DROP FUNCTION IF EXISTS core.enforce_guardian_limit_per_student();
DROP FUNCTION IF EXISTS core.max_linked_guardians_per_student();
DROP FUNCTION IF EXISTS core.generate_guardian_link_code();
DROP FUNCTION IF EXISTS core.guardian_link_code_hash(TEXT);
DROP FUNCTION IF EXISTS core.normalize_guardian_link_code(TEXT);
DROP FUNCTION IF EXISTS core.guardian_link_token_ttl();
DROP FUNCTION IF EXISTS core.parent_child_in_service(UUID, UUID);
DROP FUNCTION IF EXISTS core.parent_owns_student(UUID, UUID);
DROP FUNCTION IF EXISTS core.parent_owns_customer(UUID, UUID);
DROP FUNCTION IF EXISTS core.is_org_parent(UUID);
DROP FUNCTION IF EXISTS core.get_my_parent_customer_id(UUID);
DROP FUNCTION IF EXISTS core.get_my_parent_id();
