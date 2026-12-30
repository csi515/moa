-- 1단계: 누락된 FK 인덱스 보완 및 core 스키마 다중 Permissive RLS 정책 통합
-- 기존 접근 제어 로직(OR 조건)은 100% 동일하게 보존하며, 정책 수만 단일화하여 쿼리 평가 비용을 줄입니다.

-- 1. 누락된 FK 인덱스 추가 (unindexed_foreign_keys 해소)
CREATE INDEX IF NOT EXISTS idx_fk_core_monthly_ledger_closings_locked_by
  ON core.monthly_ledger_closings (locked_by);

-- 2. core.departments: ALL 정책을 INSERT/UPDATE/DELETE로 분리 + 중복 SELECT 제거
DROP POLICY IF EXISTS departments_owner_write ON core.departments;
DROP POLICY IF EXISTS departments_member_read ON core.departments;
DROP POLICY IF EXISTS departments_member_select ON core.departments;

CREATE POLICY departments_member_select
  ON core.departments FOR SELECT
  TO authenticated
  USING (core.is_org_member(organization_id));

CREATE POLICY departments_owner_insert
  ON core.departments FOR INSERT
  TO authenticated
  WITH CHECK (core.is_org_member(organization_id));

CREATE POLICY departments_owner_update
  ON core.departments FOR UPDATE
  TO authenticated
  USING (
    core.member_has_org_permission(organization_id, 'members_manage'::text)
    OR EXISTS (
      SELECT 1 FROM core.organization_members m
      WHERE m.organization_id = departments.organization_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role = 'owner'::core.member_role
        AND m.is_active = true
    )
  )
  WITH CHECK (core.is_org_member(organization_id));

CREATE POLICY departments_owner_delete
  ON core.departments FOR DELETE
  TO authenticated
  USING (
    core.member_has_org_permission(organization_id, 'members_manage'::text)
    OR EXISTS (
      SELECT 1 FROM core.organization_members m
      WHERE m.organization_id = departments.organization_id
        AND m.user_id = (SELECT auth.uid())
        AND m.role = 'owner'::core.member_role
        AND m.is_active = true
    )
  );

-- 3. core.organizations: SELECT(3개 -> anon 1개 + authenticated 1개), UPDATE(2개 -> 1개)
DROP POLICY IF EXISTS organizations_public_slug_select ON core.organizations;
DROP POLICY IF EXISTS organizations_select ON core.organizations;
DROP POLICY IF EXISTS organizations_super_admin_select ON core.organizations;
DROP POLICY IF EXISTS organizations_owner_update_settings ON core.organizations;
DROP POLICY IF EXISTS organizations_update ON core.organizations;

CREATE POLICY organizations_public_slug_select
  ON core.organizations FOR SELECT
  TO anon
  USING (slug IS NOT NULL AND is_active = true);

CREATE POLICY organizations_select
  ON core.organizations FOR SELECT
  TO authenticated
  USING (
    core.is_org_member(id)
    OR core.is_super_admin()
    OR (slug IS NOT NULL AND is_active = true)
  );

CREATE POLICY organizations_update
  ON core.organizations FOR UPDATE
  TO authenticated
  USING (core.is_org_owner_or_admin(id))
  WITH CHECK (core.is_org_owner_or_admin(id));

-- 4. core.schedules: SELECT(2개 -> anon 1개 + authenticated 1개)
DROP POLICY IF EXISTS schedules_select_bookable_public ON core.schedules;
DROP POLICY IF EXISTS schedules_select ON core.schedules;

CREATE POLICY schedules_select_bookable_public
  ON core.schedules FOR SELECT
  TO anon
  USING (
    is_bookable = true
    AND EXISTS (
      SELECT 1 FROM core.organizations o
      WHERE o.id = schedules.organization_id AND o.is_active = true
    )
  );

CREATE POLICY schedules_select
  ON core.schedules FOR SELECT
  TO authenticated
  USING (
    core.rls_staff_or_admin(
      organization_id,
      (
        staff_id = core.get_my_staff_id(organization_id)
        OR (customer_id IS NOT NULL AND core.staff_owns_customer(organization_id, customer_id))
      )
    )
    OR (
      is_bookable = true
      AND EXISTS (
        SELECT 1 FROM core.organizations o
        WHERE o.id = schedules.organization_id AND o.is_active = true
      )
    )
  );

-- 5. core.reservations: SELECT(4개 -> 1개), UPDATE(2개 -> 1개)
DROP POLICY IF EXISTS reservations_select_org ON core.reservations;
DROP POLICY IF EXISTS reservations_select_own ON core.reservations;
DROP POLICY IF EXISTS reservations_select_own_customer ON core.reservations;
DROP POLICY IF EXISTS reservations_select_staff ON core.reservations;
DROP POLICY IF EXISTS reservations_update_org ON core.reservations;
DROP POLICY IF EXISTS reservations_update_own_cancel ON core.reservations;

CREATE POLICY reservations_select
  ON core.reservations FOR SELECT
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR user_id = (SELECT auth.uid())
    OR (customer_id IS NOT NULL AND core.is_my_customer(organization_id, customer_id))
    OR (
      core.is_org_member(organization_id)
      AND EXISTS (
        SELECT 1 FROM core.organization_members om
        WHERE om.organization_id = reservations.organization_id
          AND om.user_id = (SELECT auth.uid())
          AND om.is_active = true
          AND om.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role, 'manager'::core.member_role, 'staff'::core.member_role, 'instructor'::core.member_role])
      )
    )
  );

CREATE POLICY reservations_update
  ON core.reservations FOR UPDATE
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR (user_id = (SELECT auth.uid()) AND status = 'requested'::core.reservation_status)
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR (user_id = (SELECT auth.uid()) AND status = 'cancelled'::core.reservation_status)
  );

-- 6. core.room_reservations: UPDATE(2개 -> 1개)
DROP POLICY IF EXISTS room_reservations_update_self_cancel ON core.room_reservations;
DROP POLICY IF EXISTS room_reservations_update_staff ON core.room_reservations;

CREATE POLICY room_reservations_update
  ON core.room_reservations FOR UPDATE
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR (requested_by = (SELECT auth.uid()) AND status = 'pending'::core.room_reservation_status)
  )
  WITH CHECK (
    core.is_org_owner_or_admin(organization_id)
    OR (requested_by = (SELECT auth.uid()) AND status = 'cancelled'::core.room_reservation_status)
  );

-- 7. core.customer_join_requests: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS customer_join_requests_select_org ON core.customer_join_requests;
DROP POLICY IF EXISTS customer_join_requests_select_own ON core.customer_join_requests;

CREATE POLICY customer_join_requests_select
  ON core.customer_join_requests FOR SELECT
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR applicant_user_id = (SELECT auth.uid())
  );

-- 8. core.organization_join_requests: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS join_requests_select_admin ON core.organization_join_requests;
DROP POLICY IF EXISTS join_requests_select_own ON core.organization_join_requests;

CREATE POLICY join_requests_select
  ON core.organization_join_requests FOR SELECT
  TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    OR organization_id IN (
      SELECT organization_members.organization_id
      FROM core.organization_members
      WHERE organization_members.user_id = (SELECT auth.uid())
        AND organization_members.role = ANY (ARRAY['owner'::core.member_role, 'admin'::core.member_role])
        AND organization_members.is_active = true
    )
  );

-- 9. core.customers: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS customers_select ON core.customers;
DROP POLICY IF EXISTS customers_select_self ON core.customers;

CREATE POLICY customers_select
  ON core.customers FOR SELECT
  TO authenticated
  USING (
    core.rls_staff_or_admin(organization_id, core.staff_owns_customer(organization_id, id))
    OR user_id = (SELECT auth.uid())
  );

-- 10. core.passes: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS passes_customer_select ON core.passes;
DROP POLICY IF EXISTS passes_staff_select ON core.passes;

CREATE POLICY passes_select
  ON core.passes FOR SELECT
  TO authenticated
  USING (
    core.is_org_staff_actor(tenant_id)
    OR (customer_id IS NOT NULL AND core.is_my_customer(tenant_id, customer_id))
  );

-- 11. core.profiles: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS profiles_select_org_members ON core.profiles;
DROP POLICY IF EXISTS profiles_select_own ON core.profiles;

CREATE POLICY profiles_select
  ON core.profiles FOR SELECT
  TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM core.organization_members om1
      JOIN core.organization_members om2 ON om1.organization_id = om2.organization_id
      WHERE om1.user_id = (SELECT auth.uid())
        AND om2.user_id = profiles.id
        AND om1.is_active = true
        AND om2.is_active = true
    )
  );

-- 12. core.parent_student_links: ALL을 INSERT/UPDATE/DELETE로 분리 + SELECT(2개 -> 1개)
DROP POLICY IF EXISTS parent_student_links_admin ON core.parent_student_links;
DROP POLICY IF EXISTS parent_student_links_org_select ON core.parent_student_links;
DROP POLICY IF EXISTS parent_student_links_select ON core.parent_student_links;

CREATE POLICY parent_student_links_select
  ON core.parent_student_links FOR SELECT
  TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.is_org_member(organization_id)
    OR core.is_org_staff_actor(organization_id)
  );

CREATE POLICY parent_student_links_admin_insert
  ON core.parent_student_links FOR INSERT
  TO authenticated
  WITH CHECK (core.is_org_admin(organization_id));

CREATE POLICY parent_student_links_admin_update
  ON core.parent_student_links FOR UPDATE
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

CREATE POLICY parent_student_links_admin_delete
  ON core.parent_student_links FOR DELETE
  TO authenticated
  USING (core.is_org_admin(organization_id));

-- 13. core.student_enrollments: ALL을 INSERT/UPDATE/DELETE로 분리 + SELECT(2개 -> 1개)
DROP POLICY IF EXISTS student_enrollments_admin ON core.student_enrollments;
DROP POLICY IF EXISTS student_enrollments_select_scoped ON core.student_enrollments;
DROP POLICY IF EXISTS student_enrollments_select_self ON core.student_enrollments;

CREATE POLICY student_enrollments_select
  ON core.student_enrollments FOR SELECT
  TO authenticated
  USING (
    core.is_org_admin(organization_id)
    OR core.is_org_staff_actor(organization_id)
    OR core.is_student_owner(student_id)
  );

CREATE POLICY student_enrollments_admin_insert
  ON core.student_enrollments FOR INSERT
  TO authenticated
  WITH CHECK (core.is_org_admin(organization_id));

CREATE POLICY student_enrollments_admin_update
  ON core.student_enrollments FOR UPDATE
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

CREATE POLICY student_enrollments_admin_delete
  ON core.student_enrollments FOR DELETE
  TO authenticated
  USING (core.is_org_admin(organization_id));

-- 14. core.students: SELECT(2개 -> 1개)
DROP POLICY IF EXISTS students_org_admin_select ON core.students;
DROP POLICY IF EXISTS students_select_self ON core.students;

CREATE POLICY students_select
  ON core.students FOR SELECT
  TO authenticated
  USING (
    core.is_student_org_admin(id)
    OR user_id = (SELECT auth.uid())
  );
