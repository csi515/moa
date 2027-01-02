-- Remote version: 20270102000430
-- Phase A: Upgrade core.dating_* RLS to 4-split staff policies & revoke anon table privileges

DO $mig$
DECLARE
  v_tbl TEXT;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'dating_venues', 'dating_customers', 'dating_customer_contacts',
    'dating_events', 'dating_applications', 'dating_rotations'
  ] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON core.%I', v_tbl || '_erp_all', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON core.%I', v_tbl || '_staff_select', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON core.%I', v_tbl || '_staff_insert', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON core.%I', v_tbl || '_staff_update', v_tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON core.%I', v_tbl || '_staff_delete', v_tbl);

    EXECUTE format('CREATE POLICY %I ON core.%I FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id))', v_tbl || '_staff_select', v_tbl);
    EXECUTE format('CREATE POLICY %I ON core.%I FOR INSERT TO authenticated WITH CHECK (core.is_org_staff_actor(organization_id))', v_tbl || '_staff_insert', v_tbl);
    EXECUTE format('CREATE POLICY %I ON core.%I FOR UPDATE TO authenticated USING (core.is_org_staff_actor(organization_id)) WITH CHECK (core.is_org_staff_actor(organization_id))', v_tbl || '_staff_update', v_tbl);
    EXECUTE format('CREATE POLICY %I ON core.%I FOR DELETE TO authenticated USING (core.is_org_staff_actor(organization_id))', v_tbl || '_staff_delete', v_tbl);

    EXECUTE format('REVOKE ALL ON TABLE core.%I FROM anon', v_tbl);
    EXECUTE format('REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE core.%I FROM authenticated', v_tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE core.%I TO authenticated', v_tbl);
  END LOOP;
END $mig$;

DROP POLICY IF EXISTS dating_votes_erp_select ON core.dating_votes;
CREATE POLICY dating_votes_erp_select ON core.dating_votes
  FOR SELECT TO authenticated USING (core.is_org_staff_actor(organization_id));

REVOKE ALL ON TABLE core.dating_votes FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER, INSERT, UPDATE, DELETE ON TABLE core.dating_votes FROM authenticated;
GRANT SELECT ON TABLE core.dating_votes TO authenticated;

REVOKE ALL ON TABLE core.dating_memos FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLE core.dating_memos FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE core.dating_memos TO authenticated;
