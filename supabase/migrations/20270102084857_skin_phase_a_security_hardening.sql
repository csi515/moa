-- P0-1: Revoke direct authenticated/anon/public EXECUTE on internal or batch-only SECURITY DEFINER RPCs
REVOKE ALL ON FUNCTION core.book_room_reservation_guarded(
  uuid, uuid, uuid, uuid, timestamp with time zone, timestamp with time zone, core.room_reservation_status, text, uuid
) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION core.lock_booking_seat(uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION core.batch_expire_passes_and_invoices() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION core.batch_expire_passes_and_invoices() TO service_role;

-- P0-2: Harden core.safety_consents & core.safety_consent_signatures
DROP POLICY IF EXISTS safety_consents_member_all ON core.safety_consents;
DROP POLICY IF EXISTS safety_consents_staff_select ON core.safety_consents;
DROP POLICY IF EXISTS safety_consents_admin_write ON core.safety_consents;

CREATE POLICY safety_consents_staff_select
  ON core.safety_consents
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE POLICY safety_consents_admin_write
  ON core.safety_consents
  FOR ALL
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

DROP POLICY IF EXISTS safety_consent_signatures_member_all ON core.safety_consent_signatures;
DROP POLICY IF EXISTS safety_consent_signatures_staff_select ON core.safety_consent_signatures;
DROP POLICY IF EXISTS safety_consent_signatures_staff_insert ON core.safety_consent_signatures;
DROP POLICY IF EXISTS safety_consent_signatures_admin_modify ON core.safety_consent_signatures;
DROP POLICY IF EXISTS safety_consent_signatures_admin_delete ON core.safety_consent_signatures;

CREATE POLICY safety_consent_signatures_staff_select
  ON core.safety_consent_signatures
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE POLICY safety_consent_signatures_staff_insert
  ON core.safety_consent_signatures
  FOR INSERT
  TO authenticated
  WITH CHECK (core.is_org_staff_actor(organization_id));

CREATE POLICY safety_consent_signatures_admin_modify
  ON core.safety_consent_signatures
  FOR UPDATE
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

CREATE POLICY safety_consent_signatures_admin_delete
  ON core.safety_consent_signatures
  FOR DELETE
  TO authenticated
  USING (core.is_org_admin(organization_id));

-- P0-3: Harden core.booking_waitlists & core.booking_seat_locks
DROP POLICY IF EXISTS booking_waitlists_tenant_all ON core.booking_waitlists;
DROP POLICY IF EXISTS booking_waitlists_staff_select ON core.booking_waitlists;
DROP POLICY IF EXISTS booking_waitlists_staff_insert ON core.booking_waitlists;
DROP POLICY IF EXISTS booking_waitlists_staff_update ON core.booking_waitlists;
DROP POLICY IF EXISTS booking_waitlists_admin_delete ON core.booking_waitlists;

CREATE POLICY booking_waitlists_staff_select
  ON core.booking_waitlists
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(tenant_id));

CREATE POLICY booking_waitlists_staff_insert
  ON core.booking_waitlists
  FOR INSERT
  TO authenticated
  WITH CHECK (core.is_org_staff_actor(tenant_id));

CREATE POLICY booking_waitlists_staff_update
  ON core.booking_waitlists
  FOR UPDATE
  TO authenticated
  USING (core.is_org_staff_actor(tenant_id))
  WITH CHECK (core.is_org_staff_actor(tenant_id));

CREATE POLICY booking_waitlists_admin_delete
  ON core.booking_waitlists
  FOR DELETE
  TO authenticated
  USING (core.is_org_admin(tenant_id));

DROP POLICY IF EXISTS booking_seat_locks_member ON core.booking_seat_locks;
DROP POLICY IF EXISTS booking_seat_locks_admin_all ON core.booking_seat_locks;
DROP POLICY IF EXISTS booking_seat_locks_staff_select ON core.booking_seat_locks;

CREATE POLICY booking_seat_locks_staff_select
  ON core.booking_seat_locks
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id));

CREATE POLICY booking_seat_locks_admin_all
  ON core.booking_seat_locks
  FOR ALL
  TO authenticated
  USING (core.is_org_admin(organization_id))
  WITH CHECK (core.is_org_admin(organization_id));

-- P0-4: Harden core.bookable_resource_reservations status transitions
DROP POLICY IF EXISTS bookable_resource_reservations_insert ON core.bookable_resource_reservations;
DROP POLICY IF EXISTS bookable_resource_reservations_update ON core.bookable_resource_reservations;

CREATE POLICY bookable_resource_reservations_insert
  ON core.bookable_resource_reservations
  FOR INSERT
  TO authenticated
  WITH CHECK (
    core.is_org_staff_actor(organization_id)
    OR (
      requested_by = (SELECT auth.uid() AS uid)
      AND status = 'pending'
    )
  );

CREATE POLICY bookable_resource_reservations_update
  ON core.bookable_resource_reservations
  FOR UPDATE
  TO authenticated
  USING (
    core.is_org_staff_actor(organization_id)
    OR (
      requested_by = (SELECT auth.uid() AS uid)
      AND status = 'pending'
    )
  )
  WITH CHECK (
    core.is_org_staff_actor(organization_id)
    OR (
      requested_by = (SELECT auth.uid() AS uid)
      AND status = 'cancelled'
    )
  );

-- P1-1: Tighten 4 is_org_member SELECT policies & simplify reservations_select
DROP POLICY IF EXISTS availability_overrides_select ON core.availability_overrides;
CREATE POLICY availability_overrides_select
  ON core.availability_overrides
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS availability_rules_select ON core.availability_rules;
CREATE POLICY availability_rules_select
  ON core.availability_rules
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS bookable_resources_select ON core.bookable_resources;
CREATE POLICY bookable_resources_select
  ON core.bookable_resources
  FOR SELECT
  TO authenticated
  USING (core.is_org_staff_actor(organization_id) OR core.is_org_admin(organization_id));

DROP POLICY IF EXISTS service_staff_select ON core.service_staff;
CREATE POLICY service_staff_select
  ON core.service_staff
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM core.services s
      WHERE s.id = service_staff.service_id
        AND core.is_org_staff_actor(s.organization_id)
    )
  );

DROP POLICY IF EXISTS reservations_select ON core.reservations;
CREATE POLICY reservations_select
  ON core.reservations
  FOR SELECT
  TO authenticated
  USING (
    core.is_org_owner_or_admin(organization_id)
    OR core.is_org_staff_actor(organization_id)
    OR user_id = (SELECT auth.uid() AS uid)
    OR (customer_id IS NOT NULL AND core.is_my_customer(organization_id, customer_id))
  );
