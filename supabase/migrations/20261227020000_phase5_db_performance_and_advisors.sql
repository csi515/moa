-- ============================================================================
-- Phase 5: DB 보안/성능 Advisor 최적화 · P1-08 잔여 비원자적 쓰기 RPC 전환
-- ============================================================================

-- 1. P1-08 잔여 비원자적 다단계 쓰기 2건의 원자적 PostgreSQL RPC 도입

CREATE OR REPLACE FUNCTION core.replace_org_parent_student_links(
  p_org_id uuid,
  p_links jsonb DEFAULT '[]'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, extensions, pg_temp
AS $$
DECLARE
  v_inserted int := 0;
  v_bridge jsonb := '{}'::jsonb;
BEGIN
  IF (SELECT auth.uid()) IS NULL OR NOT core.is_org_staff_actor(p_org_id) THEN
    RAISE EXCEPTION 'Permission denied';
  END IF;

  IF p_links IS NULL OR jsonb_typeof(p_links) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_LINKS_PAYLOAD';
  END IF;

  DELETE FROM core.parent_student_links
  WHERE organization_id = p_org_id;

  IF jsonb_array_length(p_links) > 0 THEN
    INSERT INTO core.parent_student_links (
      organization_id,
      parent_customer_id,
      student_customer_id,
      relationship,
      is_primary,
      created_at,
      updated_at
    )
    SELECT
      p_org_id,
      (item->>'parent_customer_id')::uuid,
      (item->>'student_customer_id')::uuid,
      COALESCE(NULLIF(item->>'relationship', ''), 'other')::core.guardian_relationship,
      COALESCE((item->>'is_primary')::boolean, true),
      COALESCE(NULLIF(item->>'created_at', '')::timestamptz, now()),
      COALESCE(NULLIF(item->>'updated_at', '')::timestamptz, now())
    FROM jsonb_array_elements(p_links) AS item;

    GET DIAGNOSTICS v_inserted = ROW_COUNT;
  END IF;

  v_bridge := core.sync_org_parent_student_bridge(p_org_id);

  RETURN jsonb_build_object(
    'success', true,
    'organization_id', p_org_id,
    'links_replaced', v_inserted,
    'bridge', v_bridge
  );
END;
$$;

REVOKE ALL ON FUNCTION core.replace_org_parent_student_links(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.replace_org_parent_student_links(uuid, jsonb) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION core.resubmit_approval_draft_atomic(
  p_request_id uuid,
  p_title text,
  p_content jsonb,
  p_steps jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = core, extensions, pg_temp
AS $$
DECLARE
  v_caller_uid uuid := (SELECT auth.uid());
  v_req core.approval_requests%ROWTYPE;
  v_step_count int;
  v_title text := btrim(COALESCE(p_title, ''));
BEGIN
  IF v_caller_uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHENTICATED');
  END IF;

  IF v_title = '' THEN
    RETURN jsonb_build_object('success', false, 'error', 'EMPTY_TITLE');
  END IF;

  IF p_steps IS NULL OR jsonb_typeof(p_steps) <> 'array' OR jsonb_array_length(p_steps) = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_APPROVAL_STEPS');
  END IF;

  SELECT *
  INTO v_req
  FROM core.approval_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPROVAL_REQUEST_NOT_FOUND');
  END IF;

  IF NOT core.is_org_staff_actor(v_req.organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'PERMISSION_DENIED');
  END IF;

  IF v_req.requester_id IS DISTINCT FROM v_caller_uid AND NOT core.is_org_admin(v_req.organization_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'REQUESTER_MISMATCH');
  END IF;

  IF v_req.status <> 'draft' THEN
    RETURN jsonb_build_object('success', false, 'error', 'ONLY_DRAFT_CAN_RESUBMIT');
  END IF;

  v_step_count := jsonb_array_length(p_steps);

  UPDATE core.approval_requests
  SET title = v_title,
      content = COALESCE(p_content, '{}'::jsonb),
      status = 'pending',
      current_step_order = 1,
      total_steps = v_step_count,
      rejection_reason = NULL,
      rejected_at = NULL,
      updated_at = now()
  WHERE id = p_request_id;

  DELETE FROM core.approval_steps
  WHERE request_id = p_request_id;

  INSERT INTO core.approval_steps (
    organization_id,
    request_id,
    step_order,
    step_type,
    approver_id,
    approver_name,
    approver_role,
    status
  )
  SELECT
    v_req.organization_id,
    p_request_id,
    (step->>'step_order')::int,
    COALESCE(NULLIF(step->>'step_type', ''), 'approval'),
    NULLIF(step->>'approver_id', '')::uuid,
    COALESCE(NULLIF(step->>'approver_name', ''), '결재자'),
    NULLIF(step->>'approver_role', ''),
    CASE
      WHEN (step->>'status') IN ('pending', 'waiting') THEN step->>'status'
      WHEN (step->>'step_order')::int = 1 THEN 'pending'
      ELSE 'waiting'
    END
  FROM jsonb_array_elements(p_steps) AS step;

  RETURN jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'total_steps', v_step_count
  );
END;
$$;

REVOKE ALL ON FUNCTION core.resubmit_approval_draft_atomic(uuid, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION core.resubmit_approval_draft_atomic(uuid, text, jsonb, jsonb) TO authenticated, service_role;

-- 2. 중복 인덱스 4건 제거 (duplicate_index: 4 -> 0)
DROP INDEX IF EXISTS core.idx_activities_target;
DROP INDEX IF EXISTS core.idx_customers_search_vector_gin;
DROP INDEX IF EXISTS core.idx_products_search_vector_gin;
DROP INDEX IF EXISTS core.idx_workplace_policies_search_vector_gin;

-- 3. public 스키마 확장(btree_gist) -> extensions 스키마 이전 (extension_in_public: 1 -> 0)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'btree_gist' AND n.nspname = 'public') THEN
    ALTER EXTENSION btree_gist SET SCHEMA extensions;
  END IF;
END $$;

-- 4. Security Hardening: public.rls_auto_enable() 권한 회수 + 내부 테이블 명시적 deny-all 정책
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE ALL ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO postgres, service_role;
  END IF;
END $$;

DROP POLICY IF EXISTS "guardian_link_attempts_deny_client_all" ON core."guardian_link_attempts";
CREATE POLICY "guardian_link_attempts_deny_client_all" ON core."guardian_link_attempts" FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "kiosk_pin_attempts_deny_client_all" ON core."kiosk_pin_attempts";
CREATE POLICY "kiosk_pin_attempts_deny_client_all" ON core."kiosk_pin_attempts" FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS "security_profile_email_snapshot_deny_client_all" ON core."security_profile_email_snapshot";
CREATE POLICY "security_profile_email_snapshot_deny_client_all" ON core."security_profile_email_snapshot" FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- 5. function_search_path_mutable 50건 일괄 고정 (50 -> 0)
ALTER FUNCTION "bath"."booking_payload"(p_booking bath.bookings) SET search_path = bath, core, extensions, pg_temp;
ALTER FUNCTION "bath"."room_to_json"(p_room bath.rooms) SET search_path = bath, core, extensions, pg_temp;
ALTER FUNCTION "bath"."service_payload"(p_service bath.services) SET search_path = bath, core, extensions, pg_temp;
ALTER FUNCTION "bath"."visit_to_json"(p_visit bath.visits, p_action text) SET search_path = bath, core, extensions, pg_temp;
ALTER FUNCTION "core"."assert_not_overbooked"(p_capacity integer, p_booked integer, p_message text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."bulk_import_customers"(p_tenant_id uuid, p_records jsonb) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."business_date"(p_at timestamp with time zone, p_timezone text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."business_time_text"(p_at timestamp with time zone, p_timezone text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."capacity_available"(p_capacity integer, p_booked integer) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."capacity_snapshot"(p_capacity integer, p_booked integer) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."compute_return_line_amount"(p_return_qty numeric, p_sold_qty numeric, p_unit_price numeric, p_discount_amount numeric, p_already_returned numeric) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."customer_session_payload"(p_row core.customer_sessions, p_action text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."customers_set_chosung"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."default_business_timezone"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."department_scope_allows"(p_scope text, p_member_department uuid, p_member_path text, p_resource_department uuid, p_resource_path text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."extract_korean_chosung"(p_text text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."generate_public_code"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."idempotency_advisory_lock"(p_organization_id uuid, p_key text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."location_aware_visible"(p_row_location_id uuid, p_selected_location_id uuid) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."location_business_date"(p_organization_id uuid, p_at timestamp with time zone, p_location_id uuid) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."meal_survey_cutoff_at"(p_meal_date date, p_cutoff_time time without time zone, p_prev_day boolean) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."normalize_brn"(p_brn text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."normalize_capacity"(p_capacity integer) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_assert_actor"(p_organization_id uuid) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_assert_staff"(p_organization_id uuid, p_staff_id uuid) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_can_transition_issue"(p_from core.ops_issue_status, p_to core.ops_issue_status) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_can_transition_task"(p_from core.ops_task_status, p_to core.ops_task_status) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_task_payload"(p_task core.ops_tasks, p_action text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."ops_template_payload"(p_template core.checklist_templates, p_action text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."outbox_dedupe_key"(p_event_type text, p_aggregate_type text, p_aggregate_id text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."prevent_audit_log_mutation"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."prevent_financial_ledger_mutation"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."require_outbox_worker"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."resequence_waitlist"(p_organization_id uuid, p_target_type text, p_target_id text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."resolve_business_timezone"(p_timezone text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."sanitize_audit_payload"(p_entity_type text, p_data jsonb) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."schedule_room"(p_row core.schedules) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."schedule_room_id"(p_row core.schedules) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."schedule_session_pass_id"(p_row core.schedules) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."schedule_teacher_ref"(p_row core.schedules) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."sync_customer_merged_into_id"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."sync_room_reservation_timeslot"() SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."timestamptz_from_business_local"(p_date date, p_time time without time zone, p_timezone text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."try_parse_uuid"(p_value text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."tuition_payment_idempotency_canonical"(p_organization_id uuid, p_invoice_id uuid, p_amount numeric, p_payment_method core.payment_method, p_paid_at date, p_memo text, p_cash_receipt_issued boolean) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."validate_brn_format"(p_brn text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."waitlist_lock_queue"(p_organization_id uuid, p_target_type text, p_target_id text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "core"."waitlist_payload"(p_row core.waitlist_entries, p_action text) SET search_path = core, extensions, pg_temp;
ALTER FUNCTION "piano"."attendance_class_key"(p_service_id uuid, p_metadata jsonb) SET search_path = piano, core, extensions, pg_temp;
ALTER FUNCTION "platform"."set_updated_at"() SET search_path = platform, core, extensions, pg_temp;

-- 6. 중복/겹침 다중 Permissive RLS 정책 정리 (multiple_permissive_policies 축소)
-- 6a. 동일 조건 중복 정책 제거: trial_leads, lockers, promotional_deals
DROP POLICY IF EXISTS "trial_leads_all" ON core.trial_leads;
DROP POLICY IF EXISTS "trial_leads_select" ON core.trial_leads;
DROP POLICY IF EXISTS "lockers_staff_all" ON core.lockers;
DROP POLICY IF EXISTS "lockers_member_all" ON core.lockers;
DROP POLICY IF EXISTS "lockers_customer_select" ON core.lockers;
CREATE POLICY "lockers_select" ON core.lockers FOR SELECT TO authenticated USING (core.is_org_member(tenant_id) OR ((assigned_customer_id IS NOT NULL) AND (core.is_my_customer(tenant_id, assigned_customer_id) OR core.parent_owns_student(tenant_id, assigned_customer_id))));
CREATE POLICY "lockers_member_insert" ON core.lockers FOR INSERT TO authenticated WITH CHECK (core.is_org_member(tenant_id));
CREATE POLICY "lockers_member_update" ON core.lockers FOR UPDATE TO authenticated USING (core.is_org_member(tenant_id)) WITH CHECK (core.is_org_member(tenant_id));
CREATE POLICY "lockers_member_delete" ON core.lockers FOR DELETE TO authenticated USING (core.is_org_member(tenant_id));
DROP POLICY IF EXISTS "promotional_deals_owner_all" ON core.promotional_deals;
DROP POLICY IF EXISTS "promotional_deals_tenant_all" ON core.promotional_deals;
DROP POLICY IF EXISTS "promotional_deals_customer_select" ON core.promotional_deals;
CREATE POLICY "promotional_deals_select" ON core.promotional_deals FOR SELECT TO authenticated USING (core.is_org_owner_or_admin(tenant_id) OR core.is_org_member(tenant_id));
CREATE POLICY "promotional_deals_insert" ON core.promotional_deals FOR INSERT TO authenticated WITH CHECK (core.is_org_owner_or_admin(tenant_id) OR core.is_org_member(tenant_id));
CREATE POLICY "promotional_deals_update" ON core.promotional_deals FOR UPDATE TO authenticated USING (core.is_org_owner_or_admin(tenant_id) OR core.is_org_member(tenant_id)) WITH CHECK (core.is_org_owner_or_admin(tenant_id) OR core.is_org_member(tenant_id));
CREATE POLICY "promotional_deals_delete" ON core.promotional_deals FOR DELETE TO authenticated USING (core.is_org_owner_or_admin(tenant_id) OR core.is_org_member(tenant_id));

-- 6b. SELECT 전용 정책과 겹치는 FOR ALL 쓰기 정책을 INSERT/UPDATE/DELETE로 분리
DROP POLICY IF EXISTS "assignment_items_write" ON piano.assignment_items;
CREATE POLICY "assignment_items_insert" ON piano.assignment_items FOR INSERT TO authenticated WITH CHECK (core.is_org_admin(organization_id) OR (EXISTS (SELECT 1 FROM piano.weekly_assignments wa WHERE (wa.id = assignment_items.assignment_id) AND core.rls_staff_or_admin(wa.organization_id, core.staff_owns_customer(wa.organization_id, wa.customer_id)))));
CREATE POLICY "assignment_items_update" ON piano.assignment_items FOR UPDATE TO authenticated USING (core.is_org_admin(organization_id) OR (EXISTS (SELECT 1 FROM piano.weekly_assignments wa WHERE (wa.id = assignment_items.assignment_id) AND core.rls_staff_or_admin(wa.organization_id, core.staff_owns_customer(wa.organization_id, wa.customer_id))))) WITH CHECK (core.is_org_admin(organization_id) OR (EXISTS (SELECT 1 FROM piano.weekly_assignments wa WHERE (wa.id = assignment_items.assignment_id) AND core.rls_staff_or_admin(wa.organization_id, core.staff_owns_customer(wa.organization_id, wa.customer_id)))));
CREATE POLICY "assignment_items_delete" ON piano.assignment_items FOR DELETE TO authenticated USING (core.is_org_admin(organization_id) OR (EXISTS (SELECT 1 FROM piano.weekly_assignments wa WHERE (wa.id = assignment_items.assignment_id) AND core.rls_staff_or_admin(wa.organization_id, core.staff_owns_customer(wa.organization_id, wa.customer_id)))));
DROP POLICY IF EXISTS "weekly_assignments_write" ON piano.weekly_assignments;
CREATE POLICY "weekly_assignments_insert" ON piano.weekly_assignments FOR INSERT TO authenticated WITH CHECK (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
CREATE POLICY "weekly_assignments_update" ON piano.weekly_assignments FOR UPDATE TO authenticated USING (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))) WITH CHECK (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
CREATE POLICY "weekly_assignments_delete" ON piano.weekly_assignments FOR DELETE TO authenticated USING (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
DROP POLICY IF EXISTS "academy_consents_admin_write" ON core.academy_data_sharing_consents;
CREATE POLICY "academy_consents_admin_insert" ON core.academy_data_sharing_consents FOR INSERT TO authenticated WITH CHECK (core.is_org_admin(organization_id));
CREATE POLICY "academy_consents_admin_update" ON core.academy_data_sharing_consents FOR UPDATE TO authenticated USING (core.is_org_admin(organization_id)) WITH CHECK (core.is_org_admin(organization_id));
CREATE POLICY "academy_consents_admin_delete" ON core.academy_data_sharing_consents FOR DELETE TO authenticated USING (core.is_org_admin(organization_id));
DROP POLICY IF EXISTS "medication_requests_staff_write" ON core.medication_requests;
CREATE POLICY "medication_requests_staff_insert" ON core.medication_requests FOR INSERT TO authenticated WITH CHECK (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
CREATE POLICY "medication_requests_staff_update" ON core.medication_requests FOR UPDATE TO authenticated USING (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id))) WITH CHECK (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
CREATE POLICY "medication_requests_staff_delete" ON core.medication_requests FOR DELETE TO authenticated USING (core.is_org_admin(organization_id) OR core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, customer_id)));
DROP POLICY IF EXISTS "workplace_policies_write" ON core.workplace_policies;
CREATE POLICY "workplace_policies_insert" ON core.workplace_policies FOR INSERT TO authenticated WITH CHECK (organization_id IN (SELECT organization_members.organization_id FROM core.organization_members WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true))));
CREATE POLICY "workplace_policies_update" ON core.workplace_policies FOR UPDATE TO authenticated USING (organization_id IN (SELECT organization_members.organization_id FROM core.organization_members WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true)))) WITH CHECK (organization_id IN (SELECT organization_members.organization_id FROM core.organization_members WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true))));
CREATE POLICY "workplace_policies_delete" ON core.workplace_policies FOR DELETE TO authenticated USING (organization_id IN (SELECT organization_members.organization_id FROM core.organization_members WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true))));

-- 7. auth_rls_initplan 최적화 (auth.<fn>() -> (select auth.<fn>()))
ALTER POLICY "approval_requests_org_isolation" ON "core"."approval_requests" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "approval_steps_org_isolation" ON "core"."approval_steps" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "approval_templates_org_isolation" ON "core"."approval_templates" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "assessment_results_all" ON "core"."assessment_results" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "auth_providers_self_insert" ON "core"."auth_providers" WITH CHECK ((user_id = (select auth.uid())));
ALTER POLICY "auth_providers_self_select" ON "core"."auth_providers" USING ((user_id = (select auth.uid())));
ALTER POLICY "auth_providers_self_update" ON "core"."auth_providers" USING ((user_id = (select auth.uid()))) WITH CHECK ((user_id = (select auth.uid())));
ALTER POLICY "bookable_resource_reservations_insert" ON "core"."bookable_resource_reservations" WITH CHECK ((core.is_org_staff_actor(organization_id) OR (requested_by = (select auth.uid()))));
ALTER POLICY "bookable_resource_reservations_select" ON "core"."bookable_resource_reservations" USING ((core.is_org_staff_actor(organization_id) OR (requested_by = (select auth.uid())) OR core.is_my_customer(organization_id, customer_id)));
ALTER POLICY "bookable_resource_reservations_update" ON "core"."bookable_resource_reservations" USING ((core.is_org_staff_actor(organization_id) OR (requested_by = (select auth.uid())))) WITH CHECK ((core.is_org_staff_actor(organization_id) OR (requested_by = (select auth.uid()))));
ALTER POLICY "customer_join_requests_insert_own" ON "core"."customer_join_requests" WITH CHECK ((applicant_user_id = (select auth.uid())));
ALTER POLICY "customer_join_requests_select_own" ON "core"."customer_join_requests" USING ((applicant_user_id = (select auth.uid())));
ALTER POLICY "customer_phone_history_customer_select" ON "core"."customer_phone_history" USING ((customer_id IN ( SELECT customers.id
   FROM core.customers
  WHERE ((customers.auth_user_id = (select auth.uid())) OR (customers.user_id = (select auth.uid()))))));
ALTER POLICY "customer_transfer_tokens_select" ON "core"."customer_transfer_tokens" USING (((created_by = (select auth.uid())) OR core.is_org_staff_actor(organization_id)));
ALTER POLICY "customers_select_self" ON "core"."customers" USING ((user_id = (select auth.uid())));
ALTER POLICY "dating_memos_owner_only" ON "core"."dating_memos" USING ((EXISTS ( SELECT 1
   FROM (core.dating_applications a
     JOIN core.dating_customers c ON ((c.id = a.customer_id)))
  WHERE ((a.id = dating_memos.author_app_id) AND (c.auth_user_id = (select auth.uid())))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM (core.dating_applications a
     JOIN core.dating_customers c ON ((c.id = a.customer_id)))
  WHERE ((a.id = dating_memos.author_app_id) AND (c.auth_user_id = (select auth.uid()))))));
ALTER POLICY "departments_owner_write" ON "core"."departments" USING ((core.member_has_org_permission(organization_id, 'members_manage'::text) OR (EXISTS ( SELECT 1
   FROM core.organization_members m
  WHERE ((m.organization_id = departments.organization_id) AND (m.user_id = (select auth.uid())) AND (m.role = 'owner'::core.member_role) AND (m.is_active = true)))))) WITH CHECK (core.is_org_member(organization_id));
ALTER POLICY "core_events_delete" ON "core"."events" USING ((core.is_org_member(organization_id) AND (((visibility = 'private'::text) AND (owner_user_id = (select auth.uid()))) OR ((visibility = 'public'::text) AND ((owner_user_id = (select auth.uid())) OR core.is_org_admin(organization_id))))));
ALTER POLICY "core_events_insert" ON "core"."events" WITH CHECK ((core.is_org_member(organization_id) AND ((owner_user_id IS NULL) OR (owner_user_id = (select auth.uid())))));
ALTER POLICY "core_events_select" ON "core"."events" USING ((core.is_org_member(organization_id) AND ((visibility = 'public'::text) OR (owner_user_id = (select auth.uid())))));
ALTER POLICY "core_events_update" ON "core"."events" USING ((core.is_org_member(organization_id) AND (((visibility = 'private'::text) AND (owner_user_id = (select auth.uid()))) OR ((visibility = 'public'::text) AND ((owner_user_id = (select auth.uid())) OR core.is_org_admin(organization_id)))))) WITH CHECK ((core.is_org_member(organization_id) AND (((visibility = 'private'::text) AND (owner_user_id = (select auth.uid()))) OR ((visibility = 'public'::text) AND ((owner_user_id = (select auth.uid())) OR (owner_user_id IS NULL) OR core.is_org_admin(organization_id))))));
ALTER POLICY "family_group_members_org_select" ON "core"."family_group_members" USING ((core.is_org_staff_actor(organization_id) OR (EXISTS ( SELECT 1
   FROM core.customers c
  WHERE (((c.id)::text = family_group_members.customer_id) AND (c.organization_id = family_group_members.organization_id) AND (c.user_id = (select auth.uid())))))));
ALTER POLICY "family_groups_org_select" ON "core"."family_groups" USING ((core.is_org_staff_actor(organization_id) OR (EXISTS ( SELECT 1
   FROM (core.family_group_members m
     JOIN core.customers c ON (((c.id)::text = m.customer_id)))
  WHERE ((m.group_id = family_groups.id) AND (m.organization_id = family_groups.organization_id) AND (c.organization_id = family_groups.organization_id) AND (c.user_id = (select auth.uid())))))));
ALTER POLICY "feedbacks_insert" ON "core"."feedbacks" WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "feedbacks_select" ON "core"."feedbacks" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "feedbacks_update" ON "core"."feedbacks" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true)))));
ALTER POLICY "handover_notes_select" ON "core"."handover_notes" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "handover_notes_write" ON "core"."handover_notes" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "incident_logs_all" ON "core"."incident_logs" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "journal_comments_insert" ON "core"."learning_journal_comments" WITH CHECK ((journal_id IN ( SELECT learning_journals.id
   FROM core.learning_journals
  WHERE (learning_journals.organization_id IN ( SELECT organization_members.organization_id
           FROM core.organization_members
          WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))))));
ALTER POLICY "journal_comments_select" ON "core"."learning_journal_comments" USING ((journal_id IN ( SELECT learning_journals.id
   FROM core.learning_journals
  WHERE (learning_journals.organization_id IN ( SELECT organization_members.organization_id
           FROM core.organization_members
          WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))))));
ALTER POLICY "learning_journals_select" ON "core"."learning_journals" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "learning_journals_write" ON "core"."learning_journals" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "level_assessments_all" ON "core"."level_assessments" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "meal_survey_responses_select" ON "core"."meal_survey_responses" USING ((core.is_org_member(organization_id) AND (core.can_manage_meal_survey(organization_id) OR (member_id IN ( SELECT m.id
   FROM core.organization_members m
  WHERE ((m.organization_id = meal_survey_responses.organization_id) AND (m.user_id = (select auth.uid())) AND (m.is_active = true)))))));
ALTER POLICY "notifications_select" ON "core"."notifications" USING ((core.is_org_admin(organization_id) OR ((status = 'sent'::core.notification_status) AND (((type = 'attendance'::text) AND (target_id IS NOT NULL) AND core.parent_owns_student(organization_id, target_id)) OR ((type = ANY (ARRAY['notice'::text, 'announcement'::text])) AND (target_id IS NOT NULL) AND core.parent_owns_student(organization_id, target_id)) OR ((type = ANY (ARRAY['notice'::text, 'announcement'::text])) AND ((target_type = 'all'::text) OR (target_type IS NULL)) AND (EXISTS ( SELECT 1
   FROM ((core.student_enrollments se
     JOIN core.parent_student_guardians psg ON ((psg.student_id = se.student_id)))
     JOIN core.parents p ON ((p.id = psg.parent_id)))
  WHERE ((se.organization_id = notifications.organization_id) AND (p.user_id = (select auth.uid())))))) OR ((type = ANY (ARRAY['notice'::text, 'announcement'::text])) AND (target_type ~~ 'class:%'::text) AND core.parent_child_in_service(organization_id, (SUBSTRING(target_type FROM 7))::uuid))))));
ALTER POLICY "onboarding_tokens_customer_select" ON "core"."onboarding_tokens" USING ((customer_id IN ( SELECT customers.id
   FROM core.customers
  WHERE ((customers.auth_user_id = (select auth.uid())) OR (customers.user_id = (select auth.uid()))))));
ALTER POLICY "join_requests_insert" ON "core"."organization_join_requests" WITH CHECK ((user_id = (select auth.uid())));
ALTER POLICY "join_requests_select_admin" ON "core"."organization_join_requests" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true)))));
ALTER POLICY "join_requests_select_own" ON "core"."organization_join_requests" USING ((user_id = (select auth.uid())));
ALTER POLICY "join_requests_update" ON "core"."organization_join_requests" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])) AND (organization_members.is_active = true)))));
ALTER POLICY "organizations_insert" ON "core"."organizations" WITH CHECK (((select auth.uid()) IS NOT NULL));
ALTER POLICY "parent_invitations_select" ON "core"."parent_invitations" USING ((core.is_org_admin(organization_id) OR (lower(email) = lower(( SELECT profiles.email
   FROM core.profiles
  WHERE (profiles.id = (select auth.uid())))))));
ALTER POLICY "parents_self_select" ON "core"."parents" USING ((user_id = (select auth.uid())));
ALTER POLICY "parents_self_update" ON "core"."parents" USING ((user_id = (select auth.uid())));
ALTER POLICY "payment_transactions_select" ON "core"."payment_transactions" USING ((core.has_valid_staff_token(organization_id) OR (EXISTS ( SELECT 1
   FROM core.payments p
  WHERE ((p.id = payment_transactions.payment_id) AND (p.organization_id = payment_transactions.organization_id) AND (core.parent_owns_student(p.organization_id, p.customer_id) OR (EXISTS ( SELECT 1
           FROM core.customers c
          WHERE ((c.id = p.customer_id) AND (c.organization_id = p.organization_id) AND (c.user_id = (select auth.uid())))))))))));
ALTER POLICY "payments_select" ON "core"."payments" USING ((core.has_valid_owner_token(organization_id) OR (core.has_valid_staff_token(organization_id) AND (core.member_has_org_permission(organization_id, 'finance.read'::text) OR core.member_has_org_permission(organization_id, 'billing_invoices'::text))) OR core.parent_owns_student(organization_id, customer_id) OR (EXISTS ( SELECT 1
   FROM core.customers c
  WHERE ((c.id = payments.customer_id) AND (c.organization_id = payments.organization_id) AND ((c.user_id = (select auth.uid())) OR (c.auth_user_id = (select auth.uid()))))))));
ALTER POLICY "policy_ack_insert" ON "core"."policy_acknowledgements" WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "policy_ack_select" ON "core"."policy_acknowledgements" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "profiles_insert_own" ON "core"."profiles" WITH CHECK ((id = (select auth.uid())));
ALTER POLICY "profiles_select_org_members" ON "core"."profiles" USING ((EXISTS ( SELECT 1
   FROM (core.organization_members om1
     JOIN core.organization_members om2 ON ((om1.organization_id = om2.organization_id)))
  WHERE ((om1.user_id = (select auth.uid())) AND (om2.user_id = profiles.id) AND (om1.is_active = true) AND (om2.is_active = true)))));
ALTER POLICY "profiles_select_own" ON "core"."profiles" USING ((id = (select auth.uid())));
ALTER POLICY "profiles_update_own" ON "core"."profiles" USING ((id = (select auth.uid()))) WITH CHECK ((id = (select auth.uid())));
ALTER POLICY "purchase_orders_all" ON "core"."purchase_orders" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "purchase_requisitions_org_isolation" ON "core"."purchase_requisitions" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "push_tokens_self_all" ON "core"."push_device_tokens" USING ((user_id = (select auth.uid()))) WITH CHECK ((user_id = (select auth.uid())));
ALTER POLICY "quality_records_org_isolation" ON "core"."quality_inspection_records" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "quality_standards_org_isolation" ON "core"."quality_inspection_standards" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "reservations_select_own" ON "core"."reservations" USING ((user_id = (select auth.uid())));
ALTER POLICY "reservations_select_staff" ON "core"."reservations" USING ((core.is_org_member(organization_id) AND (core.is_org_owner_or_admin(organization_id) OR (EXISTS ( SELECT 1
   FROM core.organization_members om
  WHERE ((om.organization_id = reservations.organization_id) AND (om.user_id = (select auth.uid())) AND (om.is_active = true) AND (om.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role, 'manager'::core.member_role, 'staff'::core.member_role, 'instructor'::core.member_role]))))))));
ALTER POLICY "reservations_update_own_cancel" ON "core"."reservations" USING (((user_id = (select auth.uid())) AND (status = 'requested'::core.reservation_status))) WITH CHECK (((user_id = (select auth.uid())) AND (status = 'cancelled'::core.reservation_status)));
ALTER POLICY "room_reservations_update_self_cancel" ON "core"."room_reservations" USING (((requested_by = (select auth.uid())) AND (status = 'pending'::core.room_reservation_status))) WITH CHECK (((requested_by = (select auth.uid())) AND (status = 'cancelled'::core.room_reservation_status)));
ALTER POLICY "shuttle_registrations_insert" ON "core"."shuttle_registrations" WITH CHECK ((core.is_org_member(tenant_id) AND (core.can_manage_shuttle(tenant_id) OR (EXISTS ( SELECT 1
   FROM core.organization_members m
  WHERE ((m.id = shuttle_registrations.member_id) AND (m.organization_id = shuttle_registrations.tenant_id) AND (m.user_id = (select auth.uid())) AND (m.is_active = true)))))));
ALTER POLICY "shuttle_registrations_update" ON "core"."shuttle_registrations" USING ((core.is_org_member(tenant_id) AND (core.can_manage_shuttle(tenant_id) OR (EXISTS ( SELECT 1
   FROM core.organization_members m
  WHERE ((m.id = shuttle_registrations.member_id) AND (m.organization_id = shuttle_registrations.tenant_id) AND (m.user_id = (select auth.uid())) AND (m.is_active = true))))))) WITH CHECK ((core.is_org_member(tenant_id) AND (core.can_manage_shuttle(tenant_id) OR (EXISTS ( SELECT 1
   FROM core.organization_members m
  WHERE ((m.id = shuttle_registrations.member_id) AND (m.organization_id = shuttle_registrations.tenant_id) AND (m.user_id = (select auth.uid())) AND (m.is_active = true)))))));
ALTER POLICY "shuttle_ride_requests_org_select" ON "core"."shuttle_ride_requests" USING ((core.is_org_staff_actor(organization_id) OR (EXISTS ( SELECT 1
   FROM core.customers c
  WHERE ((c.id = shuttle_ride_requests.customer_id) AND (c.organization_id = shuttle_ride_requests.organization_id) AND (c.user_id = (select auth.uid())))))));
ALTER POLICY "shuttle_ride_requests_org_write" ON "core"."shuttle_ride_requests" USING (core.is_org_staff_actor(organization_id)) WITH CHECK ((core.is_org_staff_actor(organization_id) OR (EXISTS ( SELECT 1
   FROM core.customers c
  WHERE ((c.id = shuttle_ride_requests.customer_id) AND (c.organization_id = shuttle_ride_requests.organization_id) AND (c.user_id = (select auth.uid())))))));
ALTER POLICY "space_turnarounds_all" ON "core"."space_turnarounds" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "stock_lots_org_isolation" ON "core"."stock_lots" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "students_select_self" ON "core"."students" USING ((user_id = (select auth.uid())));
ALTER POLICY "supply_restock_items_all" ON "core"."supply_restock_items" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "task_order_timelines_org_isolation" ON "core"."task_order_timelines" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "task_orders_org_isolation" ON "core"."task_orders" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "vendor_quotes_org_isolation" ON "core"."vendor_quotes" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true))))) WITH CHECK ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));
ALTER POLICY "web_push_subscriptions_user_all" ON "core"."web_push_subscriptions" USING (((select auth.uid()) = user_id)) WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "workplace_policies_select" ON "core"."workplace_policies" USING ((organization_id IN ( SELECT organization_members.organization_id
   FROM core.organization_members
  WHERE ((organization_members.user_id = (select auth.uid())) AND (organization_members.is_active = true)))));

-- 8. 미인덱싱 외래키 커버링 인덱스 보강 (205건, unindexed_foreign_keys -> 0)
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_customer_id" ON "bath"."bookings" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_reservation_id" ON "bath"."bookings" (reservation_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_resource_id" ON "bath"."bookings" (resource_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_room_id" ON "bath"."bookings" (room_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_service_id" ON "bath"."bookings" (service_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_staff_id" ON "bath"."bookings" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_bookings_staff_reservation_id" ON "bath"."bookings" (staff_reservation_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_service_resources_resource_id" ON "bath"."service_resources" (resource_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_service_staff_staff_id" ON "bath"."service_staff" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_services_product_id" ON "bath"."services" (product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_visits_customer_id" ON "bath"."visits" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_visits_entry_product_id" ON "bath"."visits" (entry_product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_visits_pass_id" ON "bath"."visits" (pass_id);
CREATE INDEX IF NOT EXISTS "idx_fk_bath_visits_staff_id" ON "bath"."visits" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_academy_data_sharing_consents_organization_id" ON "core"."academy_data_sharing_consents" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_academy_data_sharing_consents_student_id" ON "core"."academy_data_sharing_consents" (student_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_achievement_quest_members_organization_id" ON "core"."achievement_quest_members" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_activities_actor_id" ON "core"."activities" (actor_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_approval_requests_template_id" ON "core"."approval_requests" (template_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_assessment_results_organization_id" ON "core"."assessment_results" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_attendance_sessions_customer_id" ON "core"."attendance_sessions" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_audit_logs_location_id" ON "core"."audit_logs" (location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_authorization_grants_permission" ON "core"."authorization_grants" (permission);
CREATE INDEX IF NOT EXISTS "idx_fk_core_availability_overrides_staff_id" ON "core"."availability_overrides" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_availability_rules_staff_id" ON "core"."availability_rules" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_bookable_resource_reservations_customer_id" ON "core"."bookable_resource_reservations" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_bookable_resource_reservations_requested_by" ON "core"."bookable_resource_reservations" (requested_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_cctv_requests_applicant_staff_id" ON "core"."care_cctv_requests" (applicant_staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_child_records_customer_id" ON "core"."care_child_records" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_incidents_customer_id" ON "core"."care_incidents" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_incidents_staff_id" ON "core"."care_incidents" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_journals_customer_id" ON "core"."care_journals" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_journals_staff_id" ON "core"."care_journals" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_meal_samples_staff_id" ON "core"."care_meal_samples" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_pickup_logs_customer_id" ON "core"."care_pickup_logs" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_pickup_logs_staff_id" ON "core"."care_pickup_logs" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_safety_logs_staff_id" ON "core"."care_safety_logs" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_staff_health_certs_staff_id" ON "core"."care_staff_health_certs" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_care_timeline_entries_organization_id" ON "core"."care_timeline_entries" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_change_order_evaluations_change_order_id" ON "core"."change_order_evaluations" (change_order_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_change_orders_approval_request_id" ON "core"."change_orders" (approval_request_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_consultations_staff_id" ON "core"."consultations" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_credit_transactions_customer_id" ON "core"."credit_transactions" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_credit_transactions_wallet_id" ON "core"."credit_transactions" (wallet_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_credit_wallets_customer_id" ON "core"."credit_wallets" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_contacts_organization_id" ON "core"."customer_contacts" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_join_requests_reviewed_by" ON "core"."customer_join_requests" (reviewed_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_phone_history_changed_by" ON "core"."customer_phone_history" (changed_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_customer_id" ON "core"."customer_sessions" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_pass_id" ON "core"."customer_sessions" (pass_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_payment_id" ON "core"."customer_sessions" (payment_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_reservation_id" ON "core"."customer_sessions" (reservation_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_resource_id" ON "core"."customer_sessions" (resource_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_sessions_staff_id" ON "core"."customer_sessions" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_transfer_tokens_created_by" ON "core"."customer_transfer_tokens" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_customer_transfer_tokens_target_customer_id" ON "core"."customer_transfer_tokens" (target_customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_applications_customer_id" ON "core"."dating_applications" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_customer_contacts_organization_id" ON "core"."dating_customer_contacts" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_customers_auth_user_id" ON "core"."dating_customers" (auth_user_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_events_venue_id" ON "core"."dating_events" (venue_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_memos_author_app_id" ON "core"."dating_memos" (author_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_memos_organization_id" ON "core"."dating_memos" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_memos_target_app_id" ON "core"."dating_memos" (target_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_rotations_female_app_id" ON "core"."dating_rotations" (female_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_rotations_male_app_id" ON "core"."dating_rotations" (male_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_rotations_organization_id" ON "core"."dating_rotations" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_votes_organization_id" ON "core"."dating_votes" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_votes_target_app_id" ON "core"."dating_votes" (target_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_dating_votes_voter_app_id" ON "core"."dating_votes" (voter_app_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_department_members_custom_role_id" ON "core"."department_members" (custom_role_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_department_members_member_id" ON "core"."department_members" (member_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_department_members_organization_id" ON "core"."department_members" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_departments_manager_staff_id" ON "core"."departments" (manager_staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_departments_parent_id" ON "core"."departments" (parent_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_emergency_broadcast_receipts_organization_id" ON "core"."emergency_broadcast_receipts" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_entry_pass_scans_ticket_id" ON "core"."entry_pass_scans" (ticket_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_equipment_lifecycle_department_id" ON "core"."equipment_lifecycle" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_event_contest_entries_organization_id" ON "core"."event_contest_entries" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_events_owner_user_id" ON "core"."events" (owner_user_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_facility_incident_timelines_organization_id" ON "core"."facility_incident_timelines" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_family_group_members_group_id" ON "core"."family_group_members" (group_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_fsm_transition_logs_actor_id" ON "core"."fsm_transition_logs" (actor_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_enrollment_requests_reviewed_by" ON "core"."guardian_enrollment_requests" (reviewed_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_enrollment_requests_student_id" ON "core"."guardian_enrollment_requests" (student_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_link_attempts_organization_id" ON "core"."guardian_link_attempts" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_link_tokens_created_by" ON "core"."guardian_link_tokens" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_link_tokens_enrollment_id" ON "core"."guardian_link_tokens" (enrollment_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_guardian_link_tokens_student_id" ON "core"."guardian_link_tokens" (student_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_hygiene_haccp_log_department_id" ON "core"."hygiene_haccp_log" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_incident_logs_department_id" ON "core"."incident_logs" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_intake_submissions_template_id" ON "core"."intake_submissions" (template_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_inventory_product_id" ON "core"."inventory" (product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_inventory_stock_location_id" ON "core"."inventory" (stock_location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_inventory_variant_id" ON "core"."inventory" (variant_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ledger_closings_locked_by" ON "core"."ledger_closings" (locked_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_lockers_assigned_customer_id" ON "core"."lockers" (assigned_customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_maintenance_checklists_department_id" ON "core"."maintenance_checklists" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_maintenance_issues_assigned_staff_id" ON "core"."maintenance_issues" (assigned_staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_maintenance_issues_notification_id" ON "core"."maintenance_issues" (notification_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_maintenance_issues_reported_by" ON "core"."maintenance_issues" (reported_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_maintenance_issues_task_id" ON "core"."maintenance_issues" (task_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_makeup_reservations_slot_id" ON "core"."makeup_reservations" (slot_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_makeup_reservations_token_id" ON "core"."makeup_reservations" (token_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_medication_requests_customer_id" ON "core"."medication_requests" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_notifications_created_by" ON "core"."notifications" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_nps_survey_responses_organization_id" ON "core"."nps_survey_responses" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ops_task_checks_item_id" ON "core"."ops_task_checks" (item_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ops_tasks_assigned_staff_id" ON "core"."ops_tasks" (assigned_staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ops_tasks_issue_id" ON "core"."ops_tasks" (issue_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ops_tasks_notification_id" ON "core"."ops_tasks" (notification_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_ops_tasks_template_id" ON "core"."ops_tasks" (template_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_org_parent_profiles_organization_id" ON "core"."org_parent_profiles" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_organization_join_requests_approved_by" ON "core"."organization_join_requests" (approved_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_organization_members_custom_role_id" ON "core"."organization_members" (custom_role_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_organization_members_organization_role_id" ON "core"."organization_members" (organization_role_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_organization_members_parent_customer_id" ON "core"."organization_members" (parent_customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_organization_members_staff_id" ON "core"."organization_members" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_outbox_events_location_id" ON "core"."outbox_events" (location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_parent_invitations_invited_by" ON "core"."parent_invitations" (invited_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_parent_invitations_parent_customer_id" ON "core"."parent_invitations" (parent_customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_parking_registrations_batch_id" ON "core"."parking_registrations" (batch_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_payment_transactions_created_by" ON "core"."payment_transactions" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_point_transactions_customer_id" ON "core"."point_transactions" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_product_categories_parent_id" ON "core"."product_categories" (parent_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_products_category_id" ON "core"."products" (category_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_purchase_requisitions_approval_request_id" ON "core"."purchase_requisitions" (approval_request_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_quality_inspection_records_incident_report_id" ON "core"."quality_inspection_records" (incident_report_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_quality_inspection_records_standard_id" ON "core"."quality_inspection_records" (standard_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_rental_equipments_department_id" ON "core"."rental_equipments" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_reservations_cancelled_by" ON "core"."reservations" (cancelled_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_reservations_confirmed_by" ON "core"."reservations" (confirmed_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_resource_reservations_customer_id" ON "core"."resource_reservations" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_resource_reservations_requested_by" ON "core"."resource_reservations" (requested_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_room_reservations_requested_by" ON "core"."room_reservations" (requested_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_room_reservations_reviewed_by" ON "core"."room_reservations" (reviewed_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_safety_consent_signatures_organization_id" ON "core"."safety_consent_signatures" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_safety_consents_department_id" ON "core"."safety_consents" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_sale_return_items_product_id" ON "core"."sale_return_items" (product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_sale_return_items_variant_id" ON "core"."sale_return_items" (variant_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_sales_customer_id" ON "core"."sales" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_schedules_created_by" ON "core"."schedules" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_schedules_customer_id" ON "core"."schedules" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_schedules_service_id" ON "core"."schedules" (service_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_schedules_session_pass_id" ON "core"."schedules" (session_pass_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_seat_rooms_department_id" ON "core"."seat_rooms" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_service_staff_staff_id" ON "core"."service_staff" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_session_passes_customer_id" ON "core"."session_passes" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_session_passes_customer_id_organization_id" ON "core"."session_passes" (customer_id, organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_shuttle_registrations_dropoff_stop_id" ON "core"."shuttle_registrations" (dropoff_stop_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_shuttle_registrations_member_id" ON "core"."shuttle_registrations" (member_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_shuttle_registrations_pickup_stop_id" ON "core"."shuttle_registrations" (pickup_stop_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_shuttle_registrations_route_id" ON "core"."shuttle_registrations" (route_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_space_turnarounds_department_id" ON "core"."space_turnarounds" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_user_id" ON "core"."staff" (user_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_invitations_accepted_by" ON "core"."staff_invitations" (accepted_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_invitations_invited_by" ON "core"."staff_invitations" (invited_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_invitations_staff_id" ON "core"."staff_invitations" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_link_tokens_created_by" ON "core"."staff_link_tokens" (created_by);
CREATE INDEX IF NOT EXISTS "idx_fk_core_staff_link_tokens_staff_id" ON "core"."staff_link_tokens" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_locations_department_id" ON "core"."stock_locations" (department_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_lots_product_id" ON "core"."stock_lots" (product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_lots_variant_id" ON "core"."stock_lots" (variant_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_movements_destination_location_id" ON "core"."stock_movements" (destination_location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_movements_product_id" ON "core"."stock_movements" (product_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_movements_source_location_id" ON "core"."stock_movements" (source_location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_movements_stock_location_id" ON "core"."stock_movements" (stock_location_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_stock_movements_variant_id" ON "core"."stock_movements" (variant_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_substitute_bids_organization_id" ON "core"."substitute_bids" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_task_order_timelines_task_order_id" ON "core"."task_order_timelines" (task_order_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_task_orders_assigned_staff_id" ON "core"."task_orders" (assigned_staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_task_orders_customer_id" ON "core"."task_orders" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_teacher_payroll_settlements_expense_id" ON "core"."teacher_payroll_settlements" (expense_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_vendor_quotes_pr_id" ON "core"."vendor_quotes" (pr_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_volunteer_activities_created_by_member_id" ON "core"."volunteer_activities" (created_by_member_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_volunteer_signups_member_id" ON "core"."volunteer_signups" (member_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_waitlist_entries_customer_id" ON "core"."waitlist_entries" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_waitlist_entries_notification_id" ON "core"."waitlist_entries" (notification_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_waitlist_entries_reservation_id" ON "core"."waitlist_entries" (reservation_id);
CREATE INDEX IF NOT EXISTS "idx_fk_core_waitlist_entries_schedule_id" ON "core"."waitlist_entries" (schedule_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_achievements_customer_id" ON "piano"."achievements" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_achievements_organization_id" ON "piano"."achievements" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_achievements_staff_id" ON "piano"."achievements" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_assignment_items_assignment_id" ON "piano"."assignment_items" (assignment_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_assignment_items_organization_id" ON "piano"."assignment_items" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_attendance_service_id" ON "piano"."attendance" (service_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_curriculum_items_level_id" ON "piano"."curriculum_items" (level_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_curriculum_items_organization_id" ON "piano"."curriculum_items" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_curriculum_items_song_id" ON "piano"."curriculum_items" (song_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_curriculum_levels_organization_id" ON "piano"."curriculum_levels" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_customers_teacher_id" ON "piano"."customers" (teacher_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_learning_reports_organization_id" ON "piano"."learning_reports" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_learning_reports_staff_id" ON "piano"."learning_reports" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_lesson_records_service_id" ON "piano"."lesson_records" (service_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_lesson_records_staff_id" ON "piano"."lesson_records" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_performance_videos_customer_id" ON "piano"."performance_videos" (customer_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_song_progress_approved_by" ON "piano"."song_progress" (approved_by);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_song_progress_granted_by" ON "piano"."song_progress" (granted_by);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_student_curriculum_progress_curriculum_item_id" ON "piano"."student_curriculum_progress" (curriculum_item_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_student_curriculum_progress_organization_id" ON "piano"."student_curriculum_progress" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_textbook_inventory_transactions_organization_id" ON "piano"."textbook_inventory_transactions" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_textbook_sales_staff_id" ON "piano"."textbook_sales" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_textbook_sales_textbook_id" ON "piano"."textbook_sales" (textbook_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_weekly_assignments_organization_id" ON "piano"."weekly_assignments" (organization_id);
CREATE INDEX IF NOT EXISTS "idx_fk_piano_weekly_assignments_staff_id" ON "piano"."weekly_assignments" (staff_id);
CREATE INDEX IF NOT EXISTS "idx_fk_platform_subscriptions_plan_id" ON "platform"."subscriptions" (plan_id);
