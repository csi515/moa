CREATE POLICY piano_class_members_update
ON piano.class_members
FOR UPDATE
USING (core.is_org_admin(organization_id))
WITH CHECK (core.is_org_admin(organization_id));
