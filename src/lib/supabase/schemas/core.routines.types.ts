import type { Database } from '../database.types';
import type { Json, MemberRole, ScheduleStatus, ReservationStatus, PaymentStatus, PaymentMethod, SaleStatus, PointTransactionType, NotificationStatus, NotificationChannel, CustomerSessionStatus, WaitlistStatus, OpsTaskStatus, OpsTaskPriority, OpsIssueStatus } from './shared.types';

export type CoreFunctions = {
  delete_organization: {
    Args: {
      p_organization_id: string;
    };
    Returns: boolean;
  };
  get_user_memberships: {
    Args: Record<PropertyKey, never>;
    Returns: Json;
  };
  set_active_membership: {
    Args: {
      p_membership_id: string;
    };
    Returns: boolean;
  };
  seed_field_definitions_from_preset: {
    Args: {
      p_org_id: string;
      p_fields: Json;
    };
    Returns: number;
  };
  resolve_allocation_policy: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  upsert_allocation_policy: {
    Args: { p_org_id: string; p_patch?: Json };
    Returns: Database['core']['Tables']['allocation_policies']['Row'];
  };
  resolve_tax_policy: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  resolve_rounding_policy: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  seed_booking_lifecycle: {
    Args: { p_org_id: string };
    Returns: undefined;
  };
  clear_active_membership: {
    Args: Record<PropertyKey, never>;
    Returns: boolean;
  };
  search_organizations_for_enrollment: {
    Args: {
      p_query?: string;
      p_limit?: number;
    };
    Returns: Json;
  };
  find_organization_by_public_code: {
    Args: {
      p_code: string;
    };
    Returns: Json;
  };
  request_guardian_enrollment: {
    Args: {
      p_student_id: string;
      p_organization_id: string;
      p_consent_fields?: Json;
      p_notes?: string;
    };
    Returns: Json;
  };
  cancel_guardian_enrollment_request: {
    Args: {
      p_request_id: string;
    };
    Returns: Json;
  };
  get_my_enrollment_requests: {
    Args: Record<PropertyKey, never>;
    Returns: Json;
  };
  unlink_parent_enrollment: {
    Args: {
      p_enrollment_id: string;
    };
    Returns: Json;
  };
  staff_unlink_parent_enrollment: {
    Args: {
      p_org_id: string;
      p_enrollment_id: string;
    };
    Returns: Json;
  };
  get_my_student_portal_context: {
    Args: Record<PropertyKey, never>;
    Returns: Json;
  };
  request_room_reservation: {
    Args: {
      p_org_id: string;
      p_room_id: string;
      p_starts_at: string;
      p_ends_at: string;
      p_memo?: string;
    };
    Returns: string;
  };
  cancel_my_room_reservation: {
    Args: {
      p_reservation_id: string;
    };
    Returns: boolean;
  };
  review_room_reservation: {
    Args: {
      p_reservation_id: string;
      p_approve: boolean;
      p_memo?: string;
    };
    Returns: boolean;
  };
  upsert_practice_room: {
    Args: {
      p_org_id: string;
      p_name: string;
      p_capacity?: number;
      p_open_time?: Json;
      p_close_time?: Json;
      p_id?: string;
    };
    Returns: string;
  };
  create_staff_room_reservation: {
    Args: {
      p_org_id: string;
      p_room_id: string;
      p_customer_id: string;
      p_starts_at: string;
      p_ends_at: string;
      p_memo?: string;
    };
    Returns: string;
  };
  list_my_customer_join_requests: {
    Args: Record<PropertyKey, never>;
    Returns: Json;
  };
  cancel_my_customer_join_request: {
    Args: {
      p_request_id: string;
    };
    Returns: boolean;
  };
  parent_update_child: {
    Args: {
      p_student_id: string;
      p_display_name: string;
      p_birth_date?: string;
      p_relationship?: Json;
      p_gender?: string;
      p_school?: string;
      p_grade?: string;
    };
    Returns: Json;
  };
  update_my_parent_phone: {
    Args: {
      p_phone: string;
    };
    Returns: Json;
  };
  create_sale: {
    Args: {
      p_organization_id: string;
      p_customer_id?: string;
      p_payment_method?: Json;
      p_points_used?: number;
      p_items?: Json;
    };
    Returns: Json;
  };
  create_sale_return: {
    Args: {
      p_organization_id: string;
      p_sale_id: string;
      p_reason?: string;
      p_items?: Json;
    };
    Returns: Json;
  };
  apply_point_redeem_for_sale: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_sale_id: string;
      p_points_to_use: number;
      p_sale_total_amount: number;
    };
    Returns: Json;
  };
  apply_point_earn_for_sale: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_sale_id: string;
      p_points_earned: number;
      p_earn_rate_percent: number;
      p_base_amount: number;
    };
    Returns: Json;
  };
  apply_point_adjust_for_sale_return: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_return_id: string;
      p_amount: number;
      p_description?: string;
    };
    Returns: Json;
  };
  apply_stock_movement: {
    Args: {
      p_organization_id: string;
      p_product_id: string;
      p_variant_id: string;
      p_movement_type: Json;
      p_quantity: number;
      p_reference_type?: string;
      p_reference_id?: string;
      p_reason?: string;
      p_stock_location_id?: string;
    };
    Returns: Json;
  };
  ensure_monthly_tuition_invoice: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_year_month: string;
      p_title: string;
      p_billed_amount: number;
      p_due_date?: string;
      p_metadata?: Json;
      p_invoice_id?: string;
    };
    Returns: Json;
  };
  record_textbook_payment: {
    Args: {
      p_organization_id: string;
      p_sale_id: string;
      p_amount: number;
      p_payment_method: Json;
      p_payment_date?: string;
      p_memo?: string;
      p_idempotency_key?: string;
      p_student_name?: string;
      p_textbook_title?: string;
    };
    Returns: Json;
  };
  schedule_makeup: {
    Args: {
      p_organization_id: string;
      p_attendance_id: string;
      p_makeup_date: string;
      p_start_time: Json;
      p_end_time: Json;
      p_room?: string;
      p_teacher_id?: string;
      p_teacher_name?: string;
    };
    Returns: Json;
  };
  cancel_booking_as_parent: {
    Args: {
      p_organization_id: string;
      p_booking_id: string;
    };
    Returns: Json;
  };
  update_customer_phone_atomic: {
    Args: {
      p_new_phone_e164: string;
    };
    Returns: Json;
  };
  issue_customer_transfer_token: {
    Args: {
      p_organization_id: string;
      p_phone: string;
      p_customer_name: string;
      p_target_customer_id?: string;
    };
    Returns: Json;
  };
  safe_transfer_customer_identity: {
    Args: {
      p_token: string;
      p_organization_id: string;
      p_customer_name: string;
      p_phone: string;
    };
    Returns: Json;
  };
  revoke_member_token: {
    Args: {
      p_organization_id: string;
      p_user_id: string;
    };
    Returns: number;
  };
  book_schedule_slot: {
    Args: {
      p_schedule_id: string;
      p_customer_id: string;
      p_pass_id?: string;
    };
    Returns: Json;
  };
  process_approval_step_atomic: {
    Args: {
      p_request_id: string;
      p_step_id: string;
      p_action: string;
      p_comment?: string;
      p_signature_url?: string;
    };
    Returns: Json;
  };
  issue_pass_atomic: {
    Args: {
      p_organization_id: string;
      p_customer_name: string;
      p_customer_phone: string;
      p_pass_name: string;
      p_pass_type: string;
      p_total_count: number;
      p_start_date: string;
      p_expires_at: string;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  assign_locker_atomic: {
    Args: {
      p_organization_id: string;
      p_locker_id: string;
      p_customer_name: string;
      p_customer_phone: string;
      p_deposit_amount: number;
      p_monthly_fee: number;
      p_start_date: string;
      p_expires_at: string;
    };
    Returns: Json;
  };
  assign_or_revoke_member_role: {
    Args: {
      p_member_id: string;
      p_role_id: string;
      p_revoke?: boolean;
    };
    Returns: undefined;
  };
  transfer_organization_ownership: {
    Args: {
      p_organization_id: string;
      p_next_owner_member_id: string;
      p_reason: string;
    };
    Returns: undefined;
  };
  move_department: {
    Args: {
      p_department_id: string;
      p_new_parent_id: string;
    };
    Returns: undefined;
  };
  ensure_default_project_categories: {
    Args: {
      p_org: string;
    };
    Returns: undefined;
  };
  assign_department_member_role: {
    Args: {
      p_target_member_id: string;
      p_department_id: string;
      p_role_id: string;
      p_scope_type?: string;
    };
    Returns: undefined;
  };
  list_org_room_reservations: {
    Args: {
      p_org_id: string;
      p_room_id?: string;
      p_from?: string;
      p_to?: string;
      p_limit?: number;
    };
    Returns: Json;
  };
  request_member_room_reservation: {
    Args: {
      p_org_id: string;
      p_room_id: string;
      p_starts_at: string;
      p_ends_at: string;
      p_memo?: string;
    };
    Returns: string;
  };
  transfer_stock_between_locations: {
    Args: {
      p_organization_id: string;
      p_product_id: string;
      p_variant_id: string;
      p_from_location_id: string;
      p_to_location_id: string;
      p_quantity: number;
      p_reason?: string;
    };
    Returns: Json;
  };
  ensure_central_stock_location_id: {
    Args: {
      p_organization_id: string;
    };
    Returns: string;
  };
  grant_member_feature_permission: {
    Args: {
      p_target_member_id: string;
      p_feature_key: string;
      p_enabled: boolean;
    };
    Returns: undefined;
  };
  approve_guardian_enrollment: {
    Args: {
      p_request_id: string;
    };
    Returns: Json;
  };
  reject_guardian_enrollment: {
    Args: {
      p_request_id: string;
      p_reason?: string | null;
    };
    Returns: Json;
  };
  get_org_enrollment_requests: {
    Args: {
      p_org_id: string;
      p_status?: string;
    };
    Returns: {
      id: string;
      parent_id: string;
      parent_name: string;
      parent_phone: string | null;
      parent_email: string | null;
      student_id: string;
      student_name: string;
      birth_date: string | null;
      relationship: string;
      status: string;
      requested_at: string;
      reviewed_at: string | null;
      reviewed_by_name: string | null;
      rejection_reason: string | null;
      notes: string | null;
      consent_fields?: string[] | null;
      gender?: string | null;
      school?: string | null;
      grade?: string | null;
    }[];
  };
  create_organization_with_preset: {
    Args: {
      p_org_name: string;
      p_industry: string;
      p_custom_config?: Json;
    };
    Returns: Json;
  };
  claim_staff_invite: {
    Args: {
      p_token: string;
    };
    Returns: Json;
  };
  revoke_member_access: {
    Args: {
      p_member_id: string;
    };
    Returns: Json;
  };
  deduct_pass_atomic: {
    Args: {
      p_pass_id: string;
    };
    Returns: Json;
  };
  claim_store_token: {
    Args: {
      p_token: string;
    };
    Returns: Json;
  };
  consume_customer_qr: {
    Args: {
      p_token: string;
      p_tenant_id: string;
    };
    Returns: Json;
  };
  create_organization: {
    Args: {
      p_name: string;
      p_business_registration_number?: string | null;
      p_representative_name: string;
      p_business_phone?: string | null;
      p_business_address: string;
      p_industry_category: string;
      p_industry_type?: string;
      p_slug?: string | null;
      p_settings?: Record<string, unknown> | null;
      p_postal?: string | null;
      p_sido?: string | null;
      p_sigungu?: string | null;
      p_dong?: string | null;
      p_jibun?: string | null;
      p_road_address?: string | null;
      p_address_detail?: string | null;
    };
    Returns: string;
  };
  is_org_member: {
    Args: { org_id: string };
    Returns: boolean;
  };
  get_org_role: {
    Args: { org_id: string };
    Returns: MemberRole;
  };
  is_org_admin: {
    Args: { org_id: string };
    Returns: boolean;
  };
  is_org_staff_actor: {
    Args: { p_org_id: string };
    Returns: boolean;
  };
  is_known_permission: {
    Args: { p_permission: string };
    Returns: boolean;
  };
  role_has_default_permission: {
    Args: { p_role: MemberRole; p_permission: string };
    Returns: boolean;
  };
  has_permission: {
    Args: {
      p_organization_id: string;
      p_permission: string;
      p_scope_type?: string;
      p_scope_id?: string | null;
    };
    Returns: boolean;
  };
  resolve_canonical_permission: {
    Args: { p_key: string };
    Returns: string;
  };
  member_has_permission: {
    Args: { p_org: string; p_key: string };
    Returns: boolean;
  };
  org_rbac_scope_fail_closed: {
    Args: { p_org: string };
    Returns: boolean;
  };
  get_customer_masked: {
    Args: { p_org_id: string; p_customer_id: string };
    Returns: Json;
  };
  is_org_owner_or_admin: {
    Args: { org_id: string };
    Returns: boolean;
  };
  location_belongs_to_organization: {
    Args: { p_organization_id: string; p_location_id: string };
    Returns: boolean;
  };
  assert_location_in_organization: {
    Args: {
      p_organization_id: string;
      p_location_id: string | null;
      p_required?: boolean;
    };
    Returns: string | null;
  };
  location_aware_visible: {
    Args: {
      p_row_location_id: string | null;
      p_selected_location_id: string | null;
    };
    Returns: boolean;
  };
  sanitize_audit_payload: {
    Args: { p_entity_type: string; p_data: Json };
    Returns: Json;
  };
  append_audit_log: {
    Args: {
      p_organization_id: string;
      p_entity_type: string;
      p_entity_id: string;
      p_action: string;
      p_location_id?: string | null;
      p_before_data?: Json | null;
      p_after_data?: Json | null;
      p_request_id?: string | null;
      p_idempotency_key?: string | null;
    };
    Returns: string;
  };
  insert_default_organization_location: {
    Args: { p_organization_id: string };
    Returns: string;
  };
  begin_idempotency: {
    Args: {
      p_organization_id: string;
      p_key: string;
      p_operation: string;
      p_request_hash: string;
    };
    Returns: Json;
  };
  complete_idempotency: {
    Args: { p_organization_id: string; p_key: string; p_response: Json };
    Returns: undefined;
  };
  fail_idempotency: {
    Args: { p_organization_id: string; p_key: string; p_error?: string | null };
    Returns: undefined;
  };
  update_booking_status_with_pass: {
    Args: {
      p_organization_id: string;
      p_booking_id: string;
      p_new_status: ScheduleStatus;
      p_consume_on_no_show?: boolean;
    };
    Returns: Json;
  };
  update_booking_status_with_pass_idempotent: {
    Args: {
      p_organization_id: string;
      p_booking_id: string;
      p_new_status: ScheduleStatus;
      p_consume_on_no_show?: boolean;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  record_tuition_payment_idempotent: {
    Args: {
      p_organization_id: string;
      p_invoice_id: string;
      p_amount: number;
      p_payment_method: string;
      p_paid_at?: string;
      p_memo?: string | null;
      p_cash_receipt_issued?: boolean;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  record_combined_payment: {
    Args: {
      p_organization_id: string;
      p_tuition_items: Json;
      p_textbook_items: Json;
      p_payment_method: string;
      p_paid_at?: string;
      p_memo?: string | null;
      p_cash_receipt_issued?: boolean;
      p_command_key?: string | null;
    };
    Returns: Json;
  };
  enqueue_outbox_event: {
    Args: {
      p_organization_id: string;
      p_aggregate_type: string;
      p_aggregate_id: string;
      p_event_type: string;
      p_payload?: Json;
      p_location_id?: string | null;
    };
    Returns: string;
  };
  claim_outbox_events: {
    Args: { p_organization_id: string; p_limit?: number };
    Returns: Json;
  };
  complete_outbox_event: {
    Args: { p_event_id: string };
    Returns: undefined;
  };
  fail_outbox_event: {
    Args: { p_event_id: string; p_last_error?: string | null };
    Returns: undefined;
  };
  ensure_guest_customer: {
    Args: {
      p_org_id: string;
      p_name: string;
      p_phone?: string | null;
      p_email?: string | null;
      p_source?: string | null;
    };
    Returns: string;
  };
  link_customer_to_current_user: {
    Args: {
      p_customer_id: string;
      p_expected_phone?: string | null;
    };
    Returns: Json;
  };
  request_reservation: {
    Args: {
      p_schedule_id: string;
      p_applicant_name: string;
      p_applicant_phone?: string | null;
      p_applicant_email?: string | null;
      p_request_message?: string | null;
    };
    Returns: string;
  };
  confirm_reservation: {
    Args: {
      p_reservation_id: string;
    };
    Returns: boolean;
  };
  cancel_reservation: {
    Args: {
      p_reservation_id: string;
      p_cancel_reason?: string | null;
    };
    Returns: boolean;
  };
  get_organization_reservations: {
    Args: {
      p_org_id: string;
      p_status?: ReservationStatus | null;
      p_from_date?: string | null;
      p_limit?: number;
      p_offset?: number;
    };
    Returns: {
      id: string;
      schedule_id: string;
      schedule_title: string | null;
      schedule_starts_at: string;
      schedule_ends_at: string;
      customer_id: string | null;
      applicant_name: string;
      applicant_phone: string | null;
      applicant_email: string | null;
      request_message: string | null;
      status: ReservationStatus;
      confirmed_by_name: string | null;
      confirmed_at: string | null;
      cancelled_by_name: string | null;
      cancelled_at: string | null;
      cancel_reason: string | null;
      created_at: string;
    }[];
  };
  get_my_reservations: {
    Args: {
      p_status?: ReservationStatus | null;
      p_limit?: number;
    };
    Returns: {
      id: string;
      organization_id: string;
      organization_name: string;
      schedule_id: string;
      schedule_title: string | null;
      schedule_starts_at: string;
      schedule_ends_at: string;
      status: ReservationStatus;
      request_message: string | null;
      confirmed_at: string | null;
      cancelled_at: string | null;
      cancel_reason: string | null;
      created_at: string;
    }[];
  };
  delete_my_account: {
    Args: Record<string, never>;
    Returns: Json;
  };
  parent_set_child_check_in_pin: {
    Args: { p_org_id: string; p_customer_id: string; p_pin: string };
    Returns: Json;
  };
  parent_clear_child_check_in_pin: {
    Args: { p_org_id: string; p_customer_id: string };
    Returns: Json;
  };
  parent_generate_child_check_in_pin: {
    Args: { p_org_id: string; p_customer_id: string };
    Returns: Json;
  };
  invite_staff_member: {
    Args: { p_org_id: string; p_staff_id: string; p_email: string };
    Returns: Json;
  };
  revoke_staff_invitation: {
    Args: { p_org_id: string; p_staff_id: string };
    Returns: undefined;
  };
  get_staff_account_statuses: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  preview_staff_invite: {
    Args: { p_token: string };
    Returns: Json;
  };
  accept_staff_invite: {
    Args: { p_token: string };
    Returns: Json;
  };
  connect_parent_on_login: {
    Args: Record<string, never>;
    Returns: Json;
  };
  connect_staff_on_login: {
    Args: Record<string, never>;
    Returns: Json;
  };
  submit_join_request: {
    Args: { p_org_id: string; p_message?: string | null };
    Returns: string;
  };
  approve_join_request: {
    Args: { p_request_id: string };
    Returns: Json;
  };
  reject_join_request: {
    Args: { p_request_id: string; p_reason?: string | null };
    Returns: boolean;
  };
  get_organization_join_requests: {
    Args: { p_org_id: string; p_status?: string };
    Returns: Json;
  };
  get_my_join_requests: {
    Args: Record<string, never>;
    Returns: Json;
  };
  sync_auth_providers_on_login: {
    Args: Record<string, never>;
    Returns: Json;
  };
  register_auth_provider: {
    Args: {
      p_provider: string;
      p_provider_user_id: string;
      p_email?: string | null;
      p_phone?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  invite_parent_member: {
    Args: { p_org_id: string; p_parent_customer_id: string; p_email: string };
    Returns: Json;
  };
  revoke_parent_invitation: {
    Args: { p_org_id: string; p_parent_customer_id: string };
    Returns: undefined;
  };
  get_parent_account_statuses: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  ensure_global_parent_profile: {
    Args: Record<string, never>;
    Returns: string;
  };
  get_my_parent_portal_tree: {
    Args: Record<string, never>;
    Returns: Json;
  };
  create_guardian_link_token: {
    Args: {
      p_org_id: string;
      p_customer_id: string;
      p_expires_days?: number;
      p_max_uses?: number;
    };
    Returns: Json;
  };
  list_guardian_link_tokens: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  revoke_guardian_link_token: {
    Args: { p_org_id: string; p_token_id: string };
    Returns: undefined;
  };
  redeem_guardian_link_token: {
    Args: { p_token: string; p_shared_fields?: Json };
    Returns: Json;
  };
  preview_guardian_link_token: {
    Args: { p_token: string };
    Returns: Json;
  };
  max_linked_guardians_per_student: {
    Args: Record<string, never>;
    Returns: number;
  };
  parent_register_child: {
    Args: {
      p_display_name: string;
      p_birth_date?: string | null;
      p_relationship?: string;
      p_is_primary?: boolean;
    };
    Returns: Json;
  };
  ensure_org_parent_customer: {
    Args: { p_parent_id: string; p_org_id: string };
    Returns: string;
  };
  sync_org_parent_student_bridge: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  sync_guardians_for_parent_org: {
    Args: { p_parent_id: string; p_org_id: string };
    Returns: number;
  };
  sync_parent_student_links_for_parent_org: {
    Args: { p_parent_id: string; p_org_id: string };
    Returns: number;
  };
  sync_org_parent_student_links_reverse: {
    Args: { p_org_id: string };
    Returns: Json;
  };
  create_parent_invite_link_tokens: {
    Args: {
      p_org_id: string;
      p_parent_customer_id: string;
      p_expires_days?: number;
    };
    Returns: Json;
  };
  // Phase 2: Customer join & org discovery RPCs
  search_public_organizations: {
    Args: {
      p_query: string;
      p_industry_type?: string | null;
      p_limit?: number;
    };
    Returns: Array<{
      id: string;
      name: string;
      industry_type: string;
      public_code: string;
      slug: string | null;
      address: string | null;
      phone: string | null;
      is_active: boolean;
    }>;
  };
  get_public_organization_by_code: {
    Args: {
      p_code: string;
    };
    Returns: Array<{
      id: string;
      name: string;
      industry_type: string;
      public_code: string;
      slug: string | null;
      address: string | null;
      phone: string | null;
      email: string | null;
      description: string | null;
      business_hours: string | null;
      is_active: boolean;
    }>;
  };
  submit_customer_join_request: {
    Args: {
      p_org_id: string;
      p_applicant_name: string;
      p_applicant_phone?: string | null;
      p_applicant_email?: string | null;
      p_request_type?: string;
      p_message?: string | null;
      p_customer_metadata?: Json;
    };
    Returns: string;
  };
  approve_customer_join_request: {
    Args: {
      p_request_id: string;
      p_role?: string;
    };
    Returns: Json;
  };
  reject_customer_join_request: {
    Args: {
      p_request_id: string;
      p_reject_reason?: string | null;
    };
    Returns: boolean;
  };
  get_booked_consultation_slots: {
    Args: {
      p_org_id: string;
    };
    Returns: {
      booked_slot: string;
    }[];
  };
  submit_public_consultation: {
    Args: {
      p_org_id: string;
      p_contact_name: string;
      p_contact_phone: string;
      p_message: string;
      p_preferred_time?: string | null;
    };
    Returns: string;
  };
  list_org_bookable_resources: {
    Args: { p_org_id: string; p_kind?: string | null };
    Returns: Database['core']['Tables']['bookable_resources']['Row'][];
  };
  upsert_bookable_resource: {
    Args: {
      p_org_id: string;
      p_kind: string;
      p_name: string;
      p_capacity?: number;
      p_open_time?: string;
      p_close_time?: string;
      p_id?: string | null;
      p_memo?: string | null;
    };
    Returns: string;
  };
  set_bookable_resource_active: {
    Args: { p_org_id: string; p_id: string; p_active: boolean };
    Returns: boolean;
  };
  start_customer_session: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_staff_id?: string | null;
      p_source?: string | null;
      p_context?: string | null;
      p_booking_id?: string | null;
      p_reservation_id?: string | null;
      p_pass_id?: string | null;
      p_payment_id?: string | null;
      p_resource_id?: string | null;
      p_memo?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  finish_customer_session: {
    Args: { p_organization_id: string; p_session_id: string };
    Returns: Json;
  };
  cancel_customer_session: {
    Args: { p_organization_id: string; p_session_id: string };
    Returns: Json;
  };
  join_volunteer_activity: {
    Args: { p_activity_id: string };
    Returns: Json;
  };
  cancel_volunteer_signup: {
    Args: { p_activity_id: string };
    Returns: Json;
  };
  can_manage_volunteer: {
    Args: { p_org: string };
    Returns: boolean;
  };
  can_manage_meal_survey: {
    Args: { p_org: string };
    Returns: boolean;
  };
  ensure_meal_survey_settings: {
    Args: { p_org: string };
    Returns: Json;
  };
  upsert_meal_survey_settings: {
    Args: {
      p_organization_id: string;
      p_offer_breakfast: boolean;
      p_offer_lunch: boolean;
      p_offer_dinner: boolean;
      p_default_eating?: boolean;
      p_breakfast_cutoff_time?: string;
      p_breakfast_cutoff_prev_day?: boolean;
      p_lunch_cutoff_time?: string;
      p_lunch_cutoff_prev_day?: boolean;
      p_dinner_cutoff_time?: string;
      p_dinner_cutoff_prev_day?: boolean;
    };
    Returns: Json;
  };
  meal_survey_slot_writable: {
    Args: {
      p_org: string;
      p_meal_date: string;
      p_meal_slot: string;
      p_now?: string;
    };
    Returns: boolean;
  };
  bulk_skip_meal_survey_range: {
    Args: { p_organization_id: string; p_from: string; p_to: string };
    Returns: Json;
  };
  set_volunteer_signup_checkin: {
    Args: {
      p_organization_id: string;
      p_activity_id: string;
      p_member_id: string;
      p_checked_in: boolean;
    };
    Returns: Json;
  };
  upsert_meal_survey_response: {
    Args: {
      p_organization_id: string;
      p_meal_date: string;
      p_meal_slot: string;
      p_status: string;
    };
    Returns: Json;
  };
  clear_meal_survey_response: {
    Args: {
      p_organization_id: string;
      p_meal_date: string;
      p_meal_slot: string;
    };
    Returns: Json;
  };
  list_meal_survey_overview: {
    Args: {
      p_organization_id: string;
      p_from: string;
      p_to: string;
    };
    Returns: Json;
  };
  join_waitlist: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
      p_customer_id: string;
      p_schedule_id?: string | null;
      p_requested_time?: string | null;
      p_booking_id?: string | null;
      p_reservation_id?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  cancel_waitlist: {
    Args: { p_organization_id: string; p_entry_id: string };
    Returns: Json;
  };
  expire_waitlist: {
    Args: { p_organization_id: string; p_entry_id: string };
    Returns: Json;
  };
  notify_waitlist: {
    Args: { p_organization_id: string; p_entry_id: string };
    Returns: Json;
  };
  claim_waitlist_vacancy: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
      p_booking_id?: string | null;
      p_reservation_id?: string | null;
    };
    Returns: Json;
  };
  upsert_checklist_template: {
    Args: {
      p_organization_id: string;
      p_name: string;
      p_items?: Json;
      p_id?: string | null;
      p_target_type?: string | null;
      p_purpose?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  deactivate_checklist_template: {
    Args: { p_organization_id: string; p_template_id: string };
    Returns: Json;
  };
  create_ops_task: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
      p_template_id?: string | null;
      p_assigned_staff_id?: string | null;
      p_priority?: OpsTaskPriority;
      p_due_at?: string | null;
      p_issue_id?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  assign_ops_task: {
    Args: { p_organization_id: string; p_task_id: string; p_staff_id: string };
    Returns: Json;
  };
  set_ops_task_status: {
    Args: { p_organization_id: string; p_task_id: string; p_status: OpsTaskStatus };
    Returns: Json;
  };
  set_ops_task_check: {
    Args: {
      p_organization_id: string;
      p_task_id: string;
      p_check_id: string;
      p_completed: boolean;
    };
    Returns: Json;
  };
  report_maintenance_issue: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
      p_reported_by: string;
      p_description: string;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  set_maintenance_issue_status: {
    Args: {
      p_organization_id: string;
      p_issue_id: string;
      p_status: OpsIssueStatus;
      p_resolution?: string | null;
    };
    Returns: Json;
  };
  ensure_default_organization_location: {
    Args: { p_organization_id: string };
    Returns: string;
  };
  upsert_location: {
    Args: {
      p_organization_id: string;
      p_name: string;
      p_code?: string | null;
      p_slug?: string | null;
      p_address?: string | null;
      p_phone?: string | null;
      p_timezone?: string | null;
      p_id?: string | null;
      p_metadata?: Json;
    };
    Returns: Json;
  };
  set_location_active: {
    Args: { p_organization_id: string; p_location_id: string; p_active: boolean };
    Returns: Json;
  };
  is_super_admin: {
    Args: Record<string, never>;
    Returns: boolean;
  };
  admin_list_tenants: {
    Args: Record<string, never>;
    Returns: Json;
  };
  admin_list_registered_users: {
    Args: Record<string, never>;
    Returns: Json;
  };
  admin_get_tenant_detail: {
    Args: { p_organization_id: string };
    Returns: Json;
  };
  admin_get_tenant_for_impersonation: {
    Args: { p_organization_id: string };
    Returns: Json;
  };
  admin_toggle_tenant_status: {
    Args: { p_organization_id: string; p_is_active: boolean };
    Returns: Json;
  };
  admin_update_tenant_subscription: {
    Args: {
      p_organization_id: string;
      p_plan?: string | null;
      p_expires_at?: string | null;
      p_status?: string | null;
      p_payment_log?: Json | null;
      p_activate?: boolean | null;
    };
    Returns: Json;
  };
  admin_update_tenant_addons: {
    Args: {
      p_organization_id: string;
      p_custom_addons: Json;
      p_addon_billing: Json;
    };
    Returns: Json;
  };
  soft_delete_record: {
    Args: {
      p_table_name: string;
      p_record_id: string;
    };
    Returns: undefined;
  };
  process_dating_application_atomic: {
    Args: {
      p_application_id: string;
      p_action: string;
    };
    Returns: Json;
  };
  save_dating_rotations_atomic: {
    Args: {
      p_organization_id: string;
      p_event_id: string;
      p_slots: Json;
    };
    Returns: Json;
  };
  fn_book_event_plan_with_turnaround_atomic: {
    Args: {
      p_organization_id: string;
      p_entity_type: string;
      p_record_key: string;
      p_room_id: string;
      p_event_date: string;
      p_setup_start_time: string;
      p_teardown_end_time: string;
      p_payload: Json;
    };
    Returns: Json;
  };
  deduct_inventory_stock_atomic: {
    Args: {
      p_tenant_id: string;
      p_product_id: string;
      p_quantity: number;
      p_variant_id?: string | null;
      p_reference_type?: string;
      p_reference_id?: string | null;
      p_reason?: string | null;
      p_stock_location_id?: string | null;
    };
    Returns: Json;
  };
  upsert_ledger_closing_entries: {
    Args: {
      p_organization_id: string;
      p_closing_date: string;
      p_opening_cash: number;
      p_entries: Json;
    };
    Returns: Json;
  };
  lock_ledger_closing: {
    Args: {
      p_organization_id: string;
      p_closing_date: string;
      p_opening_cash: number;
      p_counted_cash: number;
      p_variance_amount: number;
      p_entries?: Json | null;
    };
    Returns: Json;
  };
  replace_org_parent_student_links: {
    Args: {
      p_org_id: string;
      p_links: Json;
    };
    Returns: Json;
  };
  resubmit_approval_draft_atomic: {
    Args: {
      p_request_id: string;
      p_title: string;
      p_content: Json;
      p_steps: Json;
    };
    Returns: Json;
  };
  _credit_wallet_ensure: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
    };
    Returns: string;
  };
  _resolve_customer_by_name_for_issue: {
    Args: {
      p_organization_id: string;
      p_customer_name: string;
      p_customer_phone: string;
    };
    Returns: string;
  };
  append_audit_log_internal: {
    Args: {
      p_organization_id: string;
      p_entity_type: string;
      p_entity_id: string;
      p_action: string;
      p_location_id?: string | null;
      p_before_data?: Json | null;
      p_after_data?: Json | null;
      p_request_id?: string | null;
      p_idempotency_key?: string | null;
      p_actor_user_id?: string | null;
    };
    Returns: string;
  };
  apply_attendance_session_pass: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_new_status: string;
      p_old_status?: string | null;
      p_apply_pass?: boolean | null;
      p_current_pass_id?: string | null;
      p_sibling_pass_id?: string | null;
      p_sibling_still_uses_pass?: boolean | null;
    };
    Returns: Json;
  };
  apply_change_order_atomic: {
    Args: {
      p_org_id: string;
      p_change_order_id: string;
      p_applied_by: string;
      p_notes?: string | null;
    };
    Returns: Json;
  };
  apply_credit_charge: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_amount: number;
      p_bonus_amount?: number | null;
      p_description?: string | null;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  apply_credit_refund: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_amount: number;
      p_description?: string | null;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  apply_credit_use: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_amount: number;
      p_description?: string | null;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  apply_point_manual_adjust: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_amount: number;
      p_description?: string | null;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  apply_stock_movement_lot_atomic: {
    Args: {
      p_organization_id: string;
      p_product_id: string;
      p_variant_id: string;
      p_movement_type: 'inbound' | 'sale' | 'return' | 'adjustment' | 'transfer';
      p_quantity: number;
      p_lot_number?: string | null;
      p_expiry_date?: string | null;
      p_location_name?: string | null;
      p_reference_type?: string | null;
      p_reference_id?: string | null;
      p_reason?: string | null;
    };
    Returns: Json;
  };
  assert_not_overbooked: {
    Args: {
      p_capacity: number;
      p_booked: number;
      p_message?: string | null;
    };
    Returns: undefined;
  };
  assert_room_slot_allowed: {
    Args: {
      p_room_id: string;
      p_starts_at: string;
      p_ends_at: string;
    };
    Returns: undefined;
  };
  attendance_action_labels: {
    Args: {
      p_industry_type: string;
      p_action: string;
    };
    Returns: Json;
  };
  batch_expire_passes_and_invoices: {
    Args: Record<PropertyKey, never>;
    Returns: undefined;
  };
  book_room_reservation_guarded: {
    Args: {
      p_org_id: string;
      p_room_id: string;
      p_customer_id: string;
      p_requested_by: string;
      p_starts_at: string;
      p_ends_at: string;
      p_status: string;
      p_memo?: string | null;
      p_reviewed_by?: string | null;
    };
    Returns: string;
  };
  bulk_import_customers: {
    Args: {
      p_tenant_id: string;
      p_records: Json;
    };
    Returns: Json;
  };
  business_date: {
    Args: {
      p_at: string;
      p_timezone?: string | null;
    };
    Returns: string;
  };
  business_time_text: {
    Args: {
      p_at: string;
      p_timezone?: string | null;
    };
    Returns: string;
  };
  can_access_department_resource: {
    Args: {
      p_org_id: string;
      p_resource_department_id: string;
    };
    Returns: boolean;
  };
  can_manage_shuttle: {
    Args: {
      p_org: string;
    };
    Returns: boolean;
  };
  capacity_available: {
    Args: {
      p_capacity: number;
      p_booked: number;
    };
    Returns: number;
  };
  capacity_snapshot: {
    Args: {
      p_capacity: number;
      p_booked: number;
    };
    Returns: Json;
  };
  check_rate_limit: {
    Args: {
      p_user_id: string;
      p_limit_type: string;
    };
    Returns: Json;
  };
  claim_store_token_v2: {
    Args: {
      p_raw_token: string;
    };
    Returns: Json;
  };
  compute_return_line_amount: {
    Args: {
      p_return_qty: number;
      p_sold_qty: number;
      p_unit_price: number;
      p_discount_amount: number;
      p_already_returned?: number | null;
    };
    Returns: number;
  };
  count_resource_occupancy: {
    Args: {
      p_resource_id: string;
      p_starts_at: string;
      p_ends_at: string;
    };
    Returns: number;
  };
  count_schedule_holding: {
    Args: {
      p_schedule_id: string;
      p_include_requested?: boolean | null;
    };
    Returns: number;
  };
  create_staff_invite_link_token: {
    Args: {
      p_org_id: string;
      p_staff_id: string;
      p_expires_days?: number | null;
    };
    Returns: Json;
  };
  current_member_department_id: {
    Args: {
      p_org_id: string;
    };
    Returns: string;
  };
  customer_session_payload: {
    Args: {
      p_row: string;
      p_action: string;
    };
    Returns: Json;
  };
  customer_status_to_enrollment: {
    Args: {
      p_status: string;
    };
    Returns: string;
  };
  default_business_timezone: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  department_scope_allows: {
    Args: {
      p_scope: string;
      p_member_department: string;
      p_member_path: string;
      p_resource_department: string;
      p_resource_path: string;
    };
    Returns: boolean;
  };
  extract_korean_chosung: {
    Args: {
      p_text: string;
    };
    Returns: string;
  };
  find_user_id_by_identity_email: {
    Args: {
      p_email: string;
    };
    Returns: string;
  };
  generate_guardian_link_code: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  generate_public_code: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  generate_staff_invite_token: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  get_dating_match_results: {
    Args: {
      p_access_token: string;
    };
    Returns: Json;
  };
  get_dating_participant_board: {
    Args: {
      p_access_token: string;
    };
    Returns: Json;
  };
  get_my_parent_customer_id: {
    Args: {
      org_id: string;
    };
    Returns: string;
  };
  get_my_parent_id: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  get_my_staff_id: {
    Args: {
      org_id: string;
    };
    Returns: string;
  };
  get_my_student_customer_id: {
    Args: {
      org_id: string;
    };
    Returns: string;
  };
  get_nts_business_service_key: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  get_organization_details_with_brn: {
    Args: {
      p_org_id: string;
    };
    Returns: Json;
  };
  get_parent_invite_email_context: {
    Args: {
      p_tokens: unknown[];
    };
    Returns: Json;
  };
  get_public_dating_events: {
    Args: {
      p_organization_id: string;
    };
    Returns: Json;
  };
  get_push_tokens_for_customer: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
    };
    Returns: Json;
  };
  guardian_link_code_hash: {
    Args: {
      p_token: string;
    };
    Returns: string;
  };
  guardian_link_rate_guard: {
    Args: {
      p_user_id: string;
      p_token_hash: string;
    };
    Returns: Json;
  };
  guardian_link_token_ttl: {
    Args: Record<PropertyKey, never>;
    Returns: string;
  };
  handle_toss_unlink: {
    Args: {
      p_toss_user_key: string;
    };
    Returns: Json;
  };
  has_any_org_role: {
    Args: {
      org_id: string;
      roles: unknown[];
    };
    Returns: boolean;
  };
  has_org_role: {
    Args: {
      org_id: string;
      want_role: MemberRole;
    };
    Returns: boolean;
  };
  has_valid_owner_token: {
    Args: {
      p_organization_id: string;
    };
    Returns: boolean;
  };
  has_valid_staff_token: {
    Args: {
      p_organization_id: string;
    };
    Returns: boolean;
  };
  hash_check_in_pin: {
    Args: {
      p_org_id: string;
      p_customer_id: string;
      p_pin: string;
    };
    Returns: string;
  };
  hash_staff_invite_token: {
    Args: {
      p_token: string;
    };
    Returns: string;
  };
  idempotency_advisory_lock: {
    Args: {
      p_organization_id: string;
      p_key: string;
    };
    Returns: undefined;
  };
  idempotency_request_hash: {
    Args: {
      p_canonical: string;
    };
    Returns: string;
  };
  is_attendance_module_enabled: {
    Args: {
      p_org_id: string;
    };
    Returns: boolean;
  };
  is_check_in_pin_used_in_org: {
    Args: {
      p_org_id: string;
      p_customer_id: string;
      p_pin: string;
    };
    Returns: boolean;
  };
  is_dept_manager_of_user: {
    Args: {
      p_org: string;
      p_target_user: string;
    };
    Returns: boolean;
  };
  is_my_customer: {
    Args: {
      org_id: string;
      customer_id: string;
    };
    Returns: boolean;
  };
  is_my_student: {
    Args: {
      student_id: string;
    };
    Returns: boolean;
  };
  is_org_owner: {
    Args: {
      org_id: string;
    };
    Returns: boolean;
  };
  is_org_parent: {
    Args: {
      org_id: string;
    };
    Returns: boolean;
  };
  is_org_staff: {
    Args: {
      org_id: string;
    };
    Returns: boolean;
  };
  is_student_org_admin: {
    Args: {
      p_student_id: string;
    };
    Returns: boolean;
  };
  is_student_owner: {
    Args: {
      p_student_id: string;
    };
    Returns: boolean;
  };
  link_toss_customer_by_phone: {
    Args: {
      p_user_id: string;
      p_toss_user_key: string;
      p_phone: string;
      p_org_id?: string | null;
    };
    Returns: Json;
  };
  list_bookable_schedules: {
    Args: {
      p_org_id: string;
      p_from_date?: string | null;
      p_to_date?: string | null;
      p_limit?: number | null;
    };
    Returns: Json;
  };
  list_org_practice_rooms: {
    Args: {
      p_org_id: string;
    };
    Returns: Json;
  };
  location_business_date: {
    Args: {
      p_organization_id: string;
      p_at?: string | null;
      p_location_id?: string | null;
    };
    Returns: string;
  };
  lock_booking_seat: {
    Args: {
      p_lock_id: string;
    };
    Returns: number;
  };
  log_guardian_link_attempt: {
    Args: {
      p_user_id: string;
      p_action: string;
      p_token_hash: string;
      p_success: boolean;
      p_reason: string;
      p_org_id: string;
    };
    Returns: undefined;
  };
  mark_customer_notification_read: {
    Args: {
      p_notification_id: string;
    };
    Returns: boolean;
  };
  meal_slot_is_offered: {
    Args: {
      p_org: string;
      p_slot: string;
    };
    Returns: boolean;
  };
  meal_survey_cutoff_at: {
    Args: {
      p_meal_date: string;
      p_cutoff_time: string;
      p_prev_day: boolean;
    };
    Returns: string;
  };
  member_has_feature_grant: {
    Args: {
      p_org_id: string;
      p_feature_key: string;
    };
    Returns: boolean;
  };
  member_has_org_permission: {
    Args: {
      p_org: string;
      p_key: string;
    };
    Returns: boolean;
  };
  merge_parent_created_student_if_duplicate: {
    Args: {
      p_parent_id: string;
      p_academy_student_id: string;
    };
    Returns: number;
  };
  normalize_brn: {
    Args: {
      p_brn: string;
    };
    Returns: string;
  };
  normalize_capacity: {
    Args: {
      p_capacity: number;
    };
    Returns: number;
  };
  normalize_guardian_link_code: {
    Args: {
      p_token: string;
    };
    Returns: string;
  };
  normalize_identity_email: {
    Args: {
      p_email: string;
    };
    Returns: string;
  };
  normalize_staff_invite_token: {
    Args: {
      p_token: string;
    };
    Returns: string;
  };
  ops_assert_actor: {
    Args: {
      p_organization_id: string;
    };
    Returns: undefined;
  };
  ops_assert_staff: {
    Args: {
      p_organization_id: string;
      p_staff_id: string;
    };
    Returns: undefined;
  };
  ops_can_transition_issue: {
    Args: {
      p_from: OpsIssueStatus;
      p_to: OpsIssueStatus;
    };
    Returns: boolean;
  };
  ops_can_transition_task: {
    Args: {
      p_from: OpsTaskStatus;
      p_to: OpsTaskStatus;
    };
    Returns: boolean;
  };
  ops_task_payload: {
    Args: {
      p_task: string;
      p_action: string;
    };
    Returns: Json;
  };
  ops_template_payload: {
    Args: {
      p_template: string;
      p_action: string;
    };
    Returns: Json;
  };
  outbox_dedupe_key: {
    Args: {
      p_event_type: string;
      p_aggregate_type: string;
      p_aggregate_id: string;
    };
    Returns: string;
  };
  parent_child_in_service: {
    Args: {
      org_id: string;
      service_id: string;
    };
    Returns: boolean;
  };
  parent_owns_customer: {
    Args: {
      org_id: string;
      cust_id: string;
    };
    Returns: boolean;
  };
  parent_owns_student: {
    Args: {
      org_id: string;
      student_id: string;
    };
    Returns: boolean;
  };
  record_quality_inspection_atomic: {
    Args: {
      p_organization_id: string;
      p_standard_id: string;
      p_lot_number: string;
      p_sample_values: Json;
      p_inspector_name: string;
      p_notes?: string | null;
    };
    Returns: Json;
  };
  record_tuition_payment: {
    Args: {
      p_organization_id: string;
      p_invoice_id: string;
      p_amount: number;
      p_payment_method: PaymentMethod;
      p_paid_at?: string | null;
      p_memo?: string | null;
      p_cash_receipt_issued?: boolean | null;
      p_idempotency_key?: string | null;
    };
    Returns: Json;
  };
  redeem_staff_invite_link_token: {
    Args: {
      p_token: string;
    };
    Returns: Json;
  };
  request_payment_cash_receipt: {
    Args: {
      p_payment_id: string;
    };
    Returns: string;
  };
  require_outbox_worker: {
    Args: Record<PropertyKey, never>;
    Returns: undefined;
  };
  resequence_waitlist: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
    };
    Returns: undefined;
  };
  resolve_business_timezone: {
    Args: {
      p_timezone: string;
    };
    Returns: string;
  };
  resolve_location_timezone: {
    Args: {
      p_organization_id: string;
      p_location_id?: string | null;
    };
    Returns: string;
  };
  revoke_staff_invite_link_token: {
    Args: {
      p_org_id: string;
      p_token_id: string;
    };
    Returns: boolean;
  };
  rls_staff_or_admin: {
    Args: {
      org_id: string;
      staff_allowed: boolean;
    };
    Returns: boolean;
  };
  schedule_room: {
    Args: {
      p_row: string;
    };
    Returns: string;
  };
  schedule_room_id: {
    Args: {
      p_row: string;
    };
    Returns: string;
  };
  schedule_session_pass_id: {
    Args: {
      p_row: string;
    };
    Returns: string;
  };
  schedule_teacher_ref: {
    Args: {
      p_row: string;
    };
    Returns: string;
  };
  select_vendor_quote_atomic: {
    Args: {
      p_pr_id: string;
      p_quote_id: string;
    };
    Returns: Json;
  };
  send_customer_notification: {
    Args: {
      p_organization_id: string;
      p_customer_id: string;
      p_title: string;
      p_body: string;
      p_category?: string | null;
      p_metadata?: Json | null;
    };
    Returns: string;
  };
  set_customer_check_in_pin: {
    Args: {
      p_org_id: string;
      p_customer_id: string;
      p_pin: string;
    };
    Returns: Json;
  };
  staff_can_access_event: {
    Args: {
      org_id: string;
      event_metadata: Json;
    };
    Returns: boolean;
  };
  staff_owns_customer: {
    Args: {
      org_id: string;
      customer_id: string;
    };
    Returns: boolean;
  };
  staff_owns_service: {
    Args: {
      org_id: string;
      service_id: string;
    };
    Returns: boolean;
  };
  submit_dating_application: {
    Args: {
      p_organization_id: string;
      p_event_id: string;
      p_name: string;
      p_gender: string;
      p_birth_year: number;
      p_phone: string;
      p_contact_id: string;
      p_job_title?: string | null;
      p_company_name?: string | null;
      p_verify_doc_url?: string | null;
      p_blocked_keywords?: unknown[] | null;
    };
    Returns: Json;
  };
  submit_dating_votes: {
    Args: {
      p_access_token: string;
      p_votes: Json;
    };
    Returns: Json;
  };
  sync_auth_providers_for_user: {
    Args: {
      p_user_id: string;
    };
    Returns: number;
  };
  timestamptz_from_business_local: {
    Args: {
      p_date: string;
      p_time: string;
      p_timezone?: string | null;
    };
    Returns: string;
  };
  toggle_check_in_by_pin: {
    Args: {
      p_org_id: string;
      p_pin: string;
      p_method?: string | null;
    };
    Returns: Json;
  };
  transition_task_order_stage_atomic: {
    Args: {
      p_order_id: string;
      p_target_stage: string;
      p_hold_reason?: string | null;
      p_note?: string | null;
    };
    Returns: Json;
  };
  try_parse_uuid: {
    Args: {
      p_value: string;
    };
    Returns: string;
  };
  tuition_payment_idempotency_canonical: {
    Args: {
      p_organization_id: string;
      p_invoice_id: string;
      p_amount: number;
      p_payment_method: PaymentMethod;
      p_paid_at: string;
      p_memo: string;
      p_cash_receipt_issued: boolean;
    };
    Returns: string;
  };
  update_staff_employment_status: {
    Args: {
      p_org_id: string;
      p_staff_id: string;
      p_status: string;
    };
    Returns: Json;
  };
  upsert_dating_memo: {
    Args: {
      p_access_token: string;
      p_target_app_id: string;
      p_rating?: number | null;
      p_note?: string | null;
    };
    Returns: Json;
  };
  user_identity_matches_email: {
    Args: {
      p_user_id: string;
      p_email: string;
    };
    Returns: boolean;
  };
  validate_brn_format: {
    Args: {
      p_brn: string;
    };
    Returns: boolean;
  };
  verify_and_link_remote_customer: {
    Args: {
      p_org_id: string;
      p_phone_e164: string;
      p_candidate_name: string;
      p_candidate_child_name?: string | null;
      p_candidate_birth_date?: string | null;
      p_candidate_service?: string | null;
    };
    Returns: Json;
  };
  waitlist_lock_queue: {
    Args: {
      p_organization_id: string;
      p_target_type: string;
      p_target_id: string;
    };
    Returns: undefined;
  };
  waitlist_payload: {
    Args: {
      p_row: string;
      p_action: string;
    };
    Returns: Json;
  };
  write_guardian_link_audit: {
    Args: {
      p_org_id: string;
      p_action: string;
      p_entity_id: string;
      p_after: Json;
    };
    Returns: undefined;
  };
}

export type CoreEnums = {
  member_role: MemberRole;
  schedule_status: ScheduleStatus;
  reservation_status: ReservationStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  sale_status: SaleStatus;
  point_transaction_type: PointTransactionType;
  notification_status: NotificationStatus;
  notification_channel: NotificationChannel;
  stock_movement_type: 'inbound' | 'sale' | 'return' | 'adjustment' | 'transfer';
  customer_session_status: CustomerSessionStatus;
  waitlist_status: WaitlistStatus;
  ops_task_status: OpsTaskStatus;
  ops_task_priority: OpsTaskPriority;
  ops_issue_status: OpsIssueStatus;
}
