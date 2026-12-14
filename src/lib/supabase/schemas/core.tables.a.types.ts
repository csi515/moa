import type { Database } from '../database.types';
import type { Json, MemberRole, ScheduleStatus, PaymentStatus, PaymentMethod, SaleStatus, PointTransactionType, NotificationStatus, NotificationChannel, CheckInMethod, GuardianRelationship, CareJournalMood, MedicationStatus } from './shared.types';

export type CoreTablesA = {
  dating_applications: {
    Row: {
      id: string;
      organization_id: string;
      event_id: string;
      customer_id: string;
      status: string;
      seat_code: string | null;
      voucher_id: string | null;
      access_token: string;
      approved_at: string | null;
      confirmed_at: string | null;
      checked_in_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      event_id: string;
      customer_id: string;
      status?: string;
      seat_code?: string | null;
      voucher_id?: string | null;
      access_token?: string;
      approved_at?: string | null;
      confirmed_at?: string | null;
      checked_in_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_applications']['Insert']>;
    Relationships: [];
  };
  dating_customer_contacts: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      contact_id: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      contact_id: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_customer_contacts']['Insert']>;
    Relationships: [];
  };
  dating_customers: {
    Row: {
      id: string;
      organization_id: string;
      auth_user_id: string | null;
      name: string;
      gender: string;
      birth_year: number;
      phone: string;
      job_title: string | null;
      company_name: string | null;
      blocked_keywords: string[];
      verify_doc_url: string | null;
      verify_status: string;
      noshow_count: number;
      is_blacklisted: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      auth_user_id?: string | null;
      name: string;
      gender: string;
      birth_year: number;
      phone: string;
      job_title?: string | null;
      company_name?: string | null;
      blocked_keywords?: string[];
      verify_doc_url?: string | null;
      verify_status?: string;
      noshow_count?: number;
      is_blacklisted?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_customers']['Insert']>;
    Relationships: [];
  };
  dating_events: {
    Row: {
      id: string;
      organization_id: string;
      venue_id: string | null;
      title: string;
      theme: string | null;
      event_date: string;
      max_male: number;
      max_female: number;
      price: number;
      bank_info: string | null;
      status: string;
      current_round: number;
      round_ends_at: string | null;
      reveal_at: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      venue_id?: string | null;
      title: string;
      theme?: string | null;
      event_date: string;
      max_male?: number;
      max_female?: number;
      price?: number;
      bank_info?: string | null;
      status?: string;
      current_round?: number;
      round_ends_at?: string | null;
      reveal_at: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_events']['Insert']>;
    Relationships: [];
  };
  dating_memos: {
    Row: {
      id: string;
      organization_id: string;
      event_id: string;
      author_app_id: string;
      target_app_id: string;
      rating: number | null;
      note: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      event_id: string;
      author_app_id: string;
      target_app_id: string;
      rating?: number | null;
      note?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_memos']['Insert']>;
    Relationships: [];
  };
  dating_rotations: {
    Row: {
      id: string;
      organization_id: string;
      event_id: string;
      round_no: number;
      table_no: number | null;
      male_app_id: string | null;
      female_app_id: string | null;
      is_bye: boolean;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      event_id: string;
      round_no: number;
      table_no?: number | null;
      male_app_id?: string | null;
      female_app_id?: string | null;
      is_bye?: boolean;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_rotations']['Insert']>;
    Relationships: [];
  };
  dating_venues: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      region: string | null;
      address: string | null;
      capacity: number;
      rental_fee: number;
      snack_cost_per_person: number;
      contact_info: string | null;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      region?: string | null;
      address?: string | null;
      capacity?: number;
      rental_fee?: number;
      snack_cost_per_person?: number;
      contact_info?: string | null;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_venues']['Insert']>;
    Relationships: [];
  };
  dating_votes: {
    Row: {
      id: string;
      organization_id: string;
      event_id: string;
      voter_app_id: string;
      target_app_id: string;
      rank: number;
      message: string | null;
      is_matched: boolean;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      event_id: string;
      voter_app_id: string;
      target_app_id: string;
      rank: number;
      message?: string | null;
      is_matched?: boolean;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['dating_votes']['Insert']>;
    Relationships: [];
  };
  family_group_members: {
    Row: {
      id: string;
      organization_id: string;
      group_id: string;
      customer_id: string;
      member_name: string;
      relationship: string;
      monthly_tuition: number;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      group_id: string;
      customer_id: string;
      member_name: string;
      relationship?: string;
      monthly_tuition?: number;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['family_group_members']['Insert']>;
    Relationships: [];
  };
  family_groups: {
    Row: {
      id: string;
      organization_id: string;
      family_name: string;
      representative_customer_id: string | null;
      representative_name: string;
      shared_credit_balance: number;
      discount_rate: number;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      family_name: string;
      representative_customer_id?: string | null;
      representative_name?: string;
      shared_credit_balance?: number;
      discount_rate?: number;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['family_groups']['Insert']>;
    Relationships: [];
  };
  referral_rewards: {
    Row: {
      id: string;
      organization_id: string;
      referrer_customer_id: string;
      referrer_name: string;
      referred_customer_id: string;
      referred_name: string;
      reward_amount: number;
      status: string;
      granted_at: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      referrer_customer_id: string;
      referrer_name: string;
      referred_customer_id: string;
      referred_name: string;
      reward_amount?: number;
      status?: string;
      granted_at?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['referral_rewards']['Insert']>;
    Relationships: [];
  };
  retention_dispatch_logs: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      customer_name: string;
      trigger_type: string;
      message_body: string;
      status: string;
      sent_at: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      customer_name: string;
      trigger_type: string;
      message_body: string;
      status?: string;
      sent_at?: string;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['retention_dispatch_logs']['Insert']>;
    Relationships: [];
  };
  retention_templates: {
    Row: {
      id: string;
      organization_id: string;
      trigger_type: string;
      title: string;
      body: string;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      trigger_type: string;
      title: string;
      body: string;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['retention_templates']['Insert']>;
    Relationships: [];
  };
  shuttle_boarding_logs: {
    Row: {
      id: string;
      organization_id: string;
      route_id: string;
      stop_id: string;
      customer_id: string;
      student_name: string;
      boarding_date: string;
      status: string;
      logged_at: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      route_id: string;
      stop_id: string;
      customer_id: string;
      student_name?: string;
      boarding_date?: string;
      status?: string;
      logged_at?: string;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['shuttle_boarding_logs']['Insert']>;
    Relationships: [];
  };
  shuttle_ride_requests: {
    Row: {
      id: string;
      organization_id: string;
      route_id: string | null;
      customer_id: string | null;
      student_name: string;
      stop_name: string;
      request_type: string;
      ride_date: string;
      status: string;
      note: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      route_id?: string | null;
      customer_id?: string | null;
      student_name: string;
      stop_name?: string;
      request_type?: string;
      ride_date?: string;
      status?: string;
      note?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['shuttle_ride_requests']['Insert']>;
    Relationships: [];
  };
  academy_data_sharing_consents: {
    Row: {
      id: string;
      parent_id: string;
      student_id: string;
      organization_id: string;
      shared_fields: Json;
      consented_at: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      parent_id: string;
      student_id: string;
      organization_id: string;
      shared_fields?: Json;
      consented_at?: string;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['academy_data_sharing_consents']['Insert']>;
    Relationships: [];
  };
  auth_providers: {
    Row: {
      id: string;
      user_id: string;
      provider: string;
      provider_user_id: string;
      email: string | null;
      phone: string | null;
      metadata: Json;
      verified_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      user_id: string;
      provider: string;
      provider_user_id: string;
      email?: string | null;
      phone?: string | null;
      metadata?: Json;
      verified_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['auth_providers']['Insert']>;
    Relationships: [];
  };
  customer_join_requests: {
    Row: {
      id: string;
      organization_id: string;
      applicant_user_id: string;
      applicant_name: string;
      applicant_phone: string | null;
      applicant_email: string | null;
      request_type: string;
      message: string | null;
      customer_metadata: Json;
      status: string;
      reviewed_by: string | null;
      reviewed_at: string | null;
      reject_reason: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      applicant_user_id: string;
      applicant_name: string;
      applicant_phone?: string | null;
      applicant_email?: string | null;
      request_type?: string;
      message?: string | null;
      customer_metadata?: Json;
      status?: string;
      reviewed_by?: string | null;
      reviewed_at?: string | null;
      reject_reason?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['customer_join_requests']['Insert']>;
    Relationships: [];
  };
  guardian_enrollment_requests: {
    Row: {
      id: string;
      parent_id: string;
      student_id: string;
      organization_id: string;
      status: string;
      requested_at: string;
      reviewed_at: string | null;
      reviewed_by: string | null;
      rejection_reason: string | null;
      consent_fields: Json;
      notes: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      parent_id: string;
      student_id: string;
      organization_id: string;
      status?: string;
      requested_at?: string;
      reviewed_at?: string | null;
      reviewed_by?: string | null;
      rejection_reason?: string | null;
      consent_fields?: Json;
      notes?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['guardian_enrollment_requests']['Insert']>;
    Relationships: [];
  };
  guardian_link_tokens: {
    Row: {
      id: string;
      organization_id: string;
      student_id: string | null;
      enrollment_id: string | null;
      token_hash: string;
      token_type: string;
      expires_at: string | null;
      max_uses: number;
      used_count: number;
      created_by: string | null;
      metadata: Json;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      student_id?: string | null;
      enrollment_id?: string | null;
      token_hash: string;
      token_type?: string;
      expires_at?: string | null;
      max_uses?: number;
      used_count?: number;
      created_by?: string | null;
      metadata?: Json;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['guardian_link_tokens']['Insert']>;
    Relationships: [];
  };
  org_parent_profiles: {
    Row: {
      parent_id: string;
      organization_id: string;
      customer_id: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      parent_id: string;
      organization_id: string;
      customer_id: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['org_parent_profiles']['Insert']>;
    Relationships: [];
  };
  organization_join_requests: {
    Row: {
      id: string;
      organization_id: string;
      user_id: string;
      requested_role: string;
      status: string;
      message: string | null;
      rejection_reason: string | null;
      approved_by: string | null;
      created_at: string;
      updated_at: string;
      resolved_at: string | null;
    };
    Insert: {
      id?: string;
      organization_id: string;
      user_id: string;
      requested_role?: string;
      status?: string;
      message?: string | null;
      rejection_reason?: string | null;
      approved_by?: string | null;
      created_at?: string;
      updated_at?: string;
      resolved_at?: string | null;
    };
    Update: Partial<Database['core']['Tables']['organization_join_requests']['Insert']>;
    Relationships: [];
  };
  organization_quotas: {
    Row: {
      id: string;
      organization_id: string;
      quota_type: string;
      quota_limit: number;
      quota_used: number;
      reset_at: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      quota_type: string;
      quota_limit: number;
      quota_used?: number;
      reset_at?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['organization_quotas']['Insert']>;
    Relationships: [];
  };
  parent_invitations: {
    Row: {
      id: string;
      organization_id: string;
      parent_customer_id: string;
      email: string;
      role: string;
      invited_by: string | null;
      status: string;
      created_at: string;
      accepted_at: string | null;
    };
    Insert: {
      id?: string;
      organization_id: string;
      parent_customer_id: string;
      email: string;
      role?: string;
      invited_by?: string | null;
      status?: string;
      created_at?: string;
      accepted_at?: string | null;
    };
    Update: Partial<Database['core']['Tables']['parent_invitations']['Insert']>;
    Relationships: [];
  };
  parent_student_guardians: {
    Row: {
      parent_id: string;
      student_id: string;
      relationship: string;
      is_primary: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      parent_id: string;
      student_id: string;
      relationship?: string;
      is_primary?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['parent_student_guardians']['Insert']>;
    Relationships: [];
  };
  parents: {
    Row: {
      id: string;
      user_id: string | null;
      name: string;
      phone: string | null;
      email: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      user_id?: string | null;
      name?: string;
      phone?: string | null;
      email?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['parents']['Insert']>;
    Relationships: [];
  };
  practice_rooms: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      capacity: number;
      open_time: string;
      close_time: string;
      is_active: boolean;
      memo: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      capacity?: number;
      open_time?: string;
      close_time?: string;
      is_active?: boolean;
      memo?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['practice_rooms']['Insert']>;
    Relationships: [];
  };
  push_device_tokens: {
    Row: {
      id: string;
      user_id: string;
      organization_id: string | null;
      token: string;
      platform: 'ios' | 'android' | 'web';
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      user_id: string;
      organization_id?: string | null;
      token: string;
      platform: 'ios' | 'android' | 'web';
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['push_device_tokens']['Insert']>;
    Relationships: [];
  };
  rate_limit_configs: {
    Row: {
      id: string;
      limit_type: string;
      max_requests: number;
      window_seconds: number;
      description: string | null;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      limit_type: string;
      max_requests: number;
      window_seconds: number;
      description?: string | null;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['rate_limit_configs']['Insert']>;
    Relationships: [];
  };
  room_reservations: {
    Row: {
      id: string;
      organization_id: string;
      room_id: string;
      customer_id: string;
      requested_by: string;
      starts_at: string;
      ends_at: string;
      status: string;
      memo: string | null;
      reviewed_by: string | null;
      reviewed_at: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      room_id: string;
      customer_id: string;
      requested_by: string;
      starts_at: string;
      ends_at: string;
      status?: string;
      memo?: string | null;
      reviewed_by?: string | null;
      reviewed_at?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['room_reservations']['Insert']>;
    Relationships: [
      {
        foreignKeyName: 'room_reservations_organization_id_fkey';
        columns: ['organization_id'];
        referencedRelation: 'organizations';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'room_reservations_room_id_fkey';
        columns: ['room_id'];
        referencedRelation: 'bookable_resources';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'room_reservations_customer_id_fkey';
        columns: ['customer_id'];
        referencedRelation: 'customers';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'room_reservations_requested_by_fkey';
        columns: ['requested_by'];
        referencedRelation: 'profiles';
        referencedColumns: ['id'];
      },
    ];
  };
  staff_invitations: {
    Row: {
      id: string;
      organization_id: string;
      staff_id: string;
      email: string;
      role: string;
      invited_by: string | null;
      status: string;
      created_at: string;
      accepted_at: string | null;
    };
    Insert: {
      id?: string;
      organization_id: string;
      staff_id: string;
      email: string;
      role?: string;
      invited_by?: string | null;
      status?: string;
      created_at?: string;
      accepted_at?: string | null;
    };
    Update: Partial<Database['core']['Tables']['staff_invitations']['Insert']>;
    Relationships: [];
  };
  student_enrollments: {
    Row: {
      id: string;
      student_id: string;
      organization_id: string;
      customer_id: string;
      status: string;
      enrolled_at: string;
      left_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      student_id: string;
      organization_id: string;
      customer_id: string;
      status?: string;
      enrolled_at?: string;
      left_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['student_enrollments']['Insert']>;
    Relationships: [];
  };
  students: {
    Row: {
      id: string;
      display_name: string;
      birth_date: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      display_name: string;
      birth_date?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['students']['Insert']>;
    Relationships: [];
  };
  anonymous_grievances: {
    Row: {
      id: string;
      organization_id: string;
      author_user_id: string | null;
      visibility: string;
      ticket_code: string;
      access_pin_hash: string | null;
      category: string;
      subject_title: string;
      incident_content: string;
      evidence_attached: boolean;
      status: string;
      investigation_feedback: string | null;
      submitted_at: string;
      resolved_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      author_user_id?: string | null;
      visibility?: string;
      ticket_code: string;
      access_pin_hash?: string | null;
      category?: string;
      subject_title: string;
      incident_content: string;
      evidence_attached?: boolean;
      status?: string;
      investigation_feedback?: string | null;
      submitted_at?: string;
      resolved_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['anonymous_grievances']['Insert']>;
    Relationships: [];
  };
  booking_seat_locks: {
    Row: {
      id: string;
      organization_id: string;
      remaining: number;
      deleted_at: string | null;
    };
    Insert: {
      id?: string;
      organization_id: string;
      remaining?: number;
      deleted_at?: string | null;
    };
    Update: Partial<Database['core']['Tables']['booking_seat_locks']['Insert']>;
    Relationships: [];
  };
  departments: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      manager_staff_id: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      manager_staff_id?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['departments']['Insert']>;
    Relationships: [];
  };
  promotional_deals: {
    Row: {
      id: string;
      tenant_id: string;
      title: string;
      target_type: 'PASS' | 'RETAIL';
      target_id: string;
      original_price: number;
      special_price: number;
      start_at: string;
      end_at: string;
      limited_quantity: number | null;
      sold_quantity: number;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      title: string;
      target_type: 'PASS' | 'RETAIL';
      target_id: string;
      original_price: number;
      special_price: number;
      start_at: string;
      end_at: string;
      limited_quantity?: number | null;
      sold_quantity?: number;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      title?: string;
      target_type?: 'PASS' | 'RETAIL';
      target_id?: string;
      original_price?: number;
      special_price?: number;
      start_at?: string;
      end_at?: string;
      limited_quantity?: number | null;
      sold_quantity?: number;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "promotional_deals_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  dispatch_orders: {
    Row: {
      id: string;
      tenant_id: string;
      customer_id: string | null;
      staff_id: string | null;
      service_name: string;
      service_address: string;
      address_detail: string | null;
      scheduled_at: string;
      estimated_duration_min: number;
      travel_buffer_min: number;
      status: 'BOOKED' | 'ASSIGNED' | 'EN_ROUTE' | 'WORKING' | 'COMPLETED' | 'CANCELLED';
      before_photo_url: string | null;
      after_photo_url: string | null;
      memo: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      customer_id?: string | null;
      staff_id?: string | null;
      service_name: string;
      service_address: string;
      address_detail?: string | null;
      scheduled_at: string;
      estimated_duration_min?: number;
      travel_buffer_min?: number;
      status?: 'BOOKED' | 'ASSIGNED' | 'EN_ROUTE' | 'WORKING' | 'COMPLETED' | 'CANCELLED';
      before_photo_url?: string | null;
      after_photo_url?: string | null;
      memo?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      customer_id?: string | null;
      staff_id?: string | null;
      service_name?: string;
      service_address?: string;
      address_detail?: string | null;
      scheduled_at?: string;
      estimated_duration_min?: number;
      travel_buffer_min?: number;
      status?: 'BOOKED' | 'ASSIGNED' | 'EN_ROUTE' | 'WORKING' | 'COMPLETED' | 'CANCELLED';
      before_photo_url?: string | null;
      after_photo_url?: string | null;
      memo?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "dispatch_orders_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  space_cleanings: {
    Row: {
      id: string;
      tenant_id: string;
      resource_id: string;
      turnaround_min: number;
      status: 'DIRTY' | 'CLEANING' | 'READY';
      cleaned_by: string | null;
      cleaned_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      resource_id: string;
      turnaround_min?: number;
      status?: 'DIRTY' | 'CLEANING' | 'READY';
      cleaned_by?: string | null;
      cleaned_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      resource_id?: string;
      turnaround_min?: number;
      status?: 'DIRTY' | 'CLEANING' | 'READY';
      cleaned_by?: string | null;
      cleaned_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "space_cleanings_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  booking_waitlists: {
    Row: {
      id: string;
      tenant_id: string;
      booking_slot_id: string;
      customer_id: string;
      pass_id: string | null;
      queue_order: number;
      status: 'WAITING' | 'OFFERED' | 'EXPIRED' | 'CONVERTED';
      offered_at: string | null;
      expires_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      booking_slot_id: string;
      customer_id: string;
      pass_id?: string | null;
      queue_order?: number;
      status?: 'WAITING' | 'OFFERED' | 'EXPIRED' | 'CONVERTED';
      offered_at?: string | null;
      expires_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      tenant_id?: string;
      booking_slot_id?: string;
      customer_id?: string;
      pass_id?: string | null;
      queue_order?: number;
      status?: 'WAITING' | 'OFFERED' | 'EXPIRED' | 'CONVERTED';
      offered_at?: string | null;
      expires_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "booking_waitlists_tenant_id_fkey";
        columns: ["tenant_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  bookable_resource_reservations: {
    Row: {
      id: string;
      organization_id: string;
      resource_id: string;
      customer_id: string | null;
      requested_by: string | null;
      time_slot: string;
      status: 'requested' | 'confirmed' | 'cancelled' | 'completed';
      memo: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      resource_id: string;
      customer_id?: string | null;
      requested_by?: string | null;
      time_slot: string;
      status?: 'requested' | 'confirmed' | 'cancelled' | 'completed';
      memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      resource_id?: string;
      customer_id?: string | null;
      requested_by?: string | null;
      time_slot?: string;
      status?: 'requested' | 'confirmed' | 'cancelled' | 'completed';
      memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "bookable_resource_reservations_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  fsm_transition_logs: {
    Row: {
      id: string;
      organization_id: string;
      domain: string;
      entity_id: string;
      from_state: string;
      to_state: string;
      actor_id: string | null;
      actor_role: string | null;
      reason: string | null;
      payload: Json;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      domain: string;
      entity_id: string;
      from_state: string;
      to_state: string;
      actor_id?: string | null;
      actor_role?: string | null;
      reason?: string | null;
      payload?: Json;
      created_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      domain?: string;
      entity_id?: string;
      from_state?: string;
      to_state?: string;
      actor_id?: string | null;
      actor_role?: string | null;
      reason?: string | null;
      payload?: Json;
      created_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "fsm_transition_logs_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  resource_reservations: {
    Row: {
      id: string;
      organization_id: string;
      resource_id: string;
      customer_id: string | null;
      requested_by: string | null;
      time_slot: string;
      status: string;
      memo: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      resource_id: string;
      customer_id?: string | null;
      requested_by?: string | null;
      time_slot: string;
      status?: string;
      memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      resource_id?: string;
      customer_id?: string | null;
      requested_by?: string | null;
      time_slot?: string;
      status?: string;
      memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "resource_reservations_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      },
      {
        foreignKeyName: "resource_reservations_resource_id_fkey";
        columns: ["resource_id"];
        isOneToOne: false;
        referencedRelation: "bookable_resources";
        referencedColumns: ["id"];
      }
    ];
  };
  financial_ledgers: {
    Row: {
      id: string;
      organization_id: string;
      account_type: string;
      reference_entity_type: string;
      reference_entity_id: string;
      entry_type: 'DEBIT' | 'CREDIT';
      amount: number;
      balance_after: number;
      description: string;
      metadata: Json;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      account_type: string;
      reference_entity_type: string;
      reference_entity_id: string;
      entry_type: 'DEBIT' | 'CREDIT';
      amount: number;
      balance_after: number;
      description: string;
      metadata?: Json;
      created_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      account_type?: string;
      reference_entity_type?: string;
      reference_entity_id?: string;
      entry_type?: 'DEBIT' | 'CREDIT';
      amount?: number;
      balance_after?: number;
      description?: string;
      metadata?: Json;
      created_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "financial_ledgers_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  activities: {
    Row: {
      id: string;
      organization_id: string;
      actor_id: string | null;
      actor_name: string;
      target_type: string;
      target_id: string;
      activity_type: string;
      title: string;
      content: string | null;
      metadata: Json;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      actor_id?: string | null;
      actor_name: string;
      target_type: string;
      target_id: string;
      activity_type: string;
      title: string;
      content?: string | null;
      metadata?: Json;
      created_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      actor_id?: string | null;
      actor_name?: string;
      target_type?: string;
      target_id?: string;
      activity_type?: string;
      title?: string;
      content?: string | null;
      metadata?: Json;
      created_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "activities_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  generic_entity_records: {
    Row: {
      id: string;
      organization_id: string;
      entity_type: string;
      reference_id: string | null;
      record_key: string | null;
      payload: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      entity_type: string;
      reference_id?: string | null;
      record_key?: string | null;
      payload?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      entity_type?: string;
      reference_id?: string | null;
      record_key?: string | null;
      payload?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: "generic_entity_records_organization_id_fkey";
        columns: ["organization_id"];
        isOneToOne: false;
        referencedRelation: "organizations";
        referencedColumns: ["id"];
      }
    ];
  };
  organizations: {
    Row: {
      id: string;
      name: string;
      industry_type: string;
      slug: string | null;
      settings: Json;
      is_active: boolean;
      public_code: string;
      postal: string | null;
      sido: string | null;
      sigungu: string | null;
      dong: string | null;
      jibun: string | null;
      road_address: string | null;
      address_detail: string | null;
      business_registration_number: string | null;
      biz_status: string | null;
      biz_checked_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      name: string;
      industry_type?: string;
      slug?: string | null;
      settings?: Json;
      is_active?: boolean;
      public_code?: string;
      postal?: string | null;
      sido?: string | null;
      sigungu?: string | null;
      dong?: string | null;
      jibun?: string | null;
      road_address?: string | null;
      address_detail?: string | null;
      business_registration_number?: string | null;
      biz_status?: string | null;
      biz_checked_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      name?: string;
      industry_type?: string;
      slug?: string | null;
      settings?: Json;
      is_active?: boolean;
      public_code?: string;
      postal?: string | null;
      sido?: string | null;
      sigungu?: string | null;
      dong?: string | null;
      jibun?: string | null;
      road_address?: string | null;
      address_detail?: string | null;
      business_registration_number?: string | null;
      biz_status?: string | null;
      biz_checked_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  profiles: {
    Row: {
      id: string;
      email: string | null;
      full_name: string | null;
      avatar_url: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id: string;
      email?: string | null;
      full_name?: string | null;
      avatar_url?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      email?: string | null;
      full_name?: string | null;
      avatar_url?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  organization_members: {
    Row: {
      id: string;
      organization_id: string;
      user_id: string;
      role: MemberRole;
      staff_id: string | null;
      parent_customer_id: string | null;
      is_active: boolean;
      custom_role_id: string | null;
      organization_role_id: string | null;
      token_version: number;
      joined_at: string;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      user_id: string;
      role?: MemberRole;
      staff_id?: string | null;
      parent_customer_id?: string | null;
      is_active?: boolean;
      custom_role_id?: string | null;
      organization_role_id?: string | null;
      token_version?: number;
      joined_at?: string;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      user_id?: string;
      role?: MemberRole;
      staff_id?: string | null;
      parent_customer_id?: string | null;
      is_active?: boolean;
      custom_role_id?: string | null;
      organization_role_id?: string | null;
      token_version?: number;
      joined_at?: string;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: 'organization_members_organization_id_fkey';
        columns: ['organization_id'];
        referencedRelation: 'organizations';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'organization_members_user_id_fkey';
        columns: ['user_id'];
        referencedRelation: 'profiles';
        referencedColumns: ['id'];
      },
    ];
  };
  organization_roles: {
    Row: {
      id: string;
      tenant_id: string;
      name: string;
      description: string;
      is_system: boolean;
      permissions: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      tenant_id: string;
      name: string;
      description?: string;
      is_system?: boolean;
      permissions?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['organization_roles']['Insert']>;
    Relationships: [];
  };
  parent_student_links: {
    Row: {
      organization_id: string;
      parent_customer_id: string;
      student_customer_id: string;
      relationship: GuardianRelationship;
      is_primary: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      organization_id: string;
      parent_customer_id: string;
      student_customer_id: string;
      relationship?: GuardianRelationship;
      is_primary?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['parent_student_links']['Insert']>;
    Relationships: [];
  };
  customers: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      phone: string | null;
      email: string | null;
      status: string;
      metadata: Json;
      memo: string | null;
      deleted_at: string | null;
      chosung: string | null;
      check_in_pin_hash: string | null;
      /** NULL = 비회원(전화 예약·원 등록). 로그인 User와 연결되면 UUID */
      user_id: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      phone?: string | null;
      email?: string | null;
      status?: string;
      metadata?: Json;
      memo?: string | null;
      deleted_at?: string | null;
      chosung?: string | null;
      check_in_pin_hash?: string | null;
      user_id?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      name?: string;
      phone?: string | null;
      email?: string | null;
      status?: string;
      metadata?: Json;
      memo?: string | null;
      deleted_at?: string | null;
      chosung?: string | null;
      check_in_pin_hash?: string | null;
      user_id?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: 'customers_organization_id_fkey';
        columns: ['organization_id'];
        referencedRelation: 'organizations';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'customers_user_id_fkey';
        columns: ['user_id'];
        referencedRelation: 'profiles';
        referencedColumns: ['id'];
      },
    ];
  };
  customer_phone_history: {
    Row: {
      id: string;
      customer_id: string;
      organization_id: string;
      old_phone: string | null;
      new_phone: string;
      changed_by: string | null;
      change_reason: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      customer_id: string;
      organization_id: string;
      old_phone?: string | null;
      new_phone: string;
      changed_by?: string | null;
      change_reason?: string;
      created_at?: string;
    };
    Update: {
      id?: string;
      customer_id?: string;
      organization_id?: string;
      old_phone?: string | null;
      new_phone?: string;
      changed_by?: string | null;
      change_reason?: string;
      created_at?: string;
    };
    Relationships: [];
  };
  attendance_sessions: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      session_date: string;
      check_in_at: string | null;
      check_out_at: string | null;
      check_in_method: CheckInMethod | null;
      check_out_method: CheckInMethod | null;
      memo: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      session_date: string;
      check_in_at?: string | null;
      check_out_at?: string | null;
      check_in_method?: CheckInMethod | null;
      check_out_method?: CheckInMethod | null;
      memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['attendance_sessions']['Insert']>;
    Relationships: [];
  };
  care_journals: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      journal_date: string;
      mood: CareJournalMood;
      meals: string;
      nap: string;
      activities: string;
      bowel: string | null;
      health_note: string | null;
      teacher_note: string;
      staff_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      journal_date: string;
      mood?: CareJournalMood;
      meals?: string;
      nap?: string;
      activities?: string;
      bowel?: string | null;
      health_note?: string | null;
      teacher_note?: string;
      staff_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_journals']['Insert']>;
    Relationships: [];
  };
  medication_requests: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      request_date: string;
      medicine_name: string;
      dosage: string;
      times: string;
      reason: string;
      guardian_name: string | null;
      status: MedicationStatus;
      administered_at: string | null;
      administered_by: string | null;
      note: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      request_date: string;
      medicine_name: string;
      dosage?: string;
      times?: string;
      reason?: string;
      guardian_name?: string | null;
      status?: MedicationStatus;
      administered_at?: string | null;
      administered_by?: string | null;
      note?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['medication_requests']['Insert']>;
    Relationships: [];
  };
  care_child_records: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      vaccination_checked_at: string | null;
      health_check_date: string | null;
      allergy_note: string | null;
      authorized_pickups: Json;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      vaccination_checked_at?: string | null;
      health_check_date?: string | null;
      allergy_note?: string | null;
      authorized_pickups?: Json;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_child_records']['Insert']>;
    Relationships: [];
  };
  care_incidents: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      occurred_at: string;
      content: string;
      action_taken: string;
      parent_notified_at: string | null;
      staff_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      occurred_at: string;
      content?: string;
      action_taken?: string;
      parent_notified_at?: string | null;
      staff_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_incidents']['Insert']>;
    Relationships: [];
  };
  care_staff_health_certs: {
    Row: {
      id: string;
      organization_id: string;
      staff_id: string;
      expires_at: string;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      staff_id: string;
      expires_at: string;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_staff_health_certs']['Insert']>;
    Relationships: [];
  };
  care_safety_logs: {
    Row: {
      id: string;
      organization_id: string;
      log_date: string;
      kind: 'fire_drill' | 'safety_inspection';
      items: Json;
      note: string | null;
      staff_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      log_date: string;
      kind: 'fire_drill' | 'safety_inspection';
      items?: Json;
      note?: string | null;
      staff_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_safety_logs']['Insert']>;
    Relationships: [];
  };
  care_meal_samples: {
    Row: {
      id: string;
      organization_id: string;
      menu_name: string;
      stored_at: string;
      dispose_at: string;
      staff_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      menu_name: string;
      stored_at: string;
      dispose_at: string;
      staff_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_meal_samples']['Insert']>;
    Relationships: [];
  };
  care_cctv_requests: {
    Row: {
      id: string;
      organization_id: string;
      requested_at: string;
      purpose: string;
      applicant_name: string;
      applicant_staff_id: string | null;
      status: 'requested' | 'approved' | 'rejected';
      reviewed_at: string | null;
      reviewed_by: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      requested_at: string;
      purpose?: string;
      applicant_name?: string;
      applicant_staff_id?: string | null;
      status?: 'requested' | 'approved' | 'rejected';
      reviewed_at?: string | null;
      reviewed_by?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_cctv_requests']['Insert']>;
    Relationships: [];
  };
  care_pickup_logs: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      pickup_date: string;
      picked_up_at: string;
      picker_name: string;
      relation: string;
      outside_consent: boolean;
      staff_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      pickup_date: string;
      picked_up_at: string;
      picker_name?: string;
      relation?: string;
      outside_consent?: boolean;
      staff_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['care_pickup_logs']['Insert']>;
    Relationships: [];
  };
  customer_contacts: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      name: string;
      relationship: string | null;
      phone: string | null;
      email: string | null;
      is_primary: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      name: string;
      relationship?: string | null;
      phone?: string | null;
      email?: string | null;
      is_primary?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      customer_id?: string;
      name?: string;
      relationship?: string | null;
      phone?: string | null;
      email?: string | null;
      is_primary?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  staff: {
    Row: {
      id: string;
      organization_id: string;
      user_id: string | null;
      name: string;
      phone: string | null;
      email: string | null;
      status: string;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      user_id?: string | null;
      name: string;
      phone?: string | null;
      email?: string | null;
      status?: string;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      user_id?: string | null;
      name?: string;
      phone?: string | null;
      email?: string | null;
      status?: string;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  services: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      description: string | null;
      price: number;
      duration_minutes: number;
      is_active: boolean;
      is_schedulable: boolean;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      description?: string | null;
      price?: number;
      duration_minutes?: number;
      is_active?: boolean;
      is_schedulable?: boolean;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      name?: string;
      description?: string | null;
      price?: number;
      duration_minutes?: number;
      is_active?: boolean;
      is_schedulable?: boolean;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  service_staff: {
    Row: {
      service_id: string;
      staff_id: string;
    };
    Insert: {
      service_id: string;
      staff_id: string;
    };
    Update: {
      service_id?: string;
      staff_id?: string;
    };
    Relationships: [];
  };
  schedules: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string | null;
      staff_id: string | null;
      service_id: string | null;
      starts_at: string;
      ends_at: string;
      status: ScheduleStatus;
      memo: string | null;
      metadata: Json;
      session_pass_id: string | null;
      room: string | null;
      room_id: string | null;
      created_by: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id?: string | null;
      staff_id?: string | null;
      service_id?: string | null;
      starts_at: string;
      ends_at: string;
      status?: ScheduleStatus;
      memo?: string | null;
      metadata?: Json;
      session_pass_id?: string | null;
      room?: string | null;
      room_id?: string | null;
      created_by?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      customer_id?: string | null;
      staff_id?: string | null;
      service_id?: string | null;
      starts_at?: string;
      ends_at?: string;
      status?: ScheduleStatus;
      memo?: string | null;
      metadata?: Json;
      session_pass_id?: string | null;
      room?: string | null;
      room_id?: string | null;
      created_by?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [
      {
        foreignKeyName: 'schedules_session_pass_id_fkey';
        columns: ['session_pass_id'];
        referencedRelation: 'session_passes';
        referencedColumns: ['id'];
      },
    ];
  };
  payments: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      title: string;
      billed_amount: number;
      paid_amount: number;
      due_date: string | null;
      status: PaymentStatus;
      payment_method: PaymentMethod | null;
      paid_at: string | null;
      receipt_number: string | null;
      memo: string | null;
      metadata: Json;
      sent_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      title: string;
      billed_amount?: number;
      paid_amount?: number;
      due_date?: string | null;
      status?: PaymentStatus;
      payment_method?: PaymentMethod | null;
      paid_at?: string | null;
      receipt_number?: string | null;
      memo?: string | null;
      metadata?: Json;
      sent_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      customer_id?: string;
      title?: string;
      billed_amount?: number;
      paid_amount?: number;
      due_date?: string | null;
      status?: PaymentStatus;
      payment_method?: PaymentMethod | null;
      paid_at?: string | null;
      receipt_number?: string | null;
      memo?: string | null;
      metadata?: Json;
      sent_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  payment_transactions: {
    Row: {
      id: string;
      organization_id: string;
      payment_id: string;
      amount: number;
      payment_method: PaymentMethod;
      paid_at: string;
      receipt_number: string | null;
      memo: string | null;
      cash_receipt_issued: boolean;
      created_by: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      payment_id: string;
      amount: number;
      payment_method: PaymentMethod;
      paid_at?: string;
      receipt_number?: string | null;
      memo?: string | null;
      cash_receipt_issued?: boolean;
      created_by?: string | null;
      created_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      payment_id?: string;
      amount?: number;
      payment_method?: PaymentMethod;
      paid_at?: string;
      receipt_number?: string | null;
      memo?: string | null;
      cash_receipt_issued?: boolean;
      created_by?: string | null;
      created_at?: string;
    };
    Relationships: [];
  };
  expenses: {
    Row: {
      id: string;
      organization_id: string;
      expense_date: string;
      category: string;
      amount: number;
      payment_method: PaymentMethod;
      description: string;
      recipient: string | null;
      vendor: string | null;
      memo: string | null;
      receipt_memo: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      expense_date: string;
      category: string;
      amount: number;
      payment_method?: PaymentMethod;
      description?: string;
      recipient?: string | null;
      vendor?: string | null;
      memo?: string | null;
      receipt_memo?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['expenses']['Insert']>;
    Relationships: [];
  };
  allocation_policies: {
    Row: {
      organization_id: string;
      overbook_mode: string;
      negative_stock_mode: string;
      hold_ttl_seconds: number;
      allow_waitlist: boolean;
      enable_safety_stock_alert: boolean;
      default_safety_stock: number;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      organization_id: string;
      overbook_mode?: string;
      negative_stock_mode?: string;
      hold_ttl_seconds?: number;
      allow_waitlist?: boolean;
      enable_safety_stock_alert?: boolean;
      default_safety_stock?: number;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['allocation_policies']['Insert']>;
    Relationships: [];
  };
  tax_policies: {
    Row: {
      organization_id: string;
      mode: string;
      rate: number;
      exempt_codes: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      organization_id: string;
      mode?: string;
      rate?: number;
      exempt_codes?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['tax_policies']['Insert']>;
    Relationships: [];
  };
  rounding_policies: {
    Row: {
      organization_id: string;
      mode: string;
      unit: number;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      organization_id: string;
      mode?: string;
      unit?: number;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['rounding_policies']['Insert']>;
    Relationships: [];
  };
  lifecycle_definitions: {
    Row: {
      id: string;
      organization_id: string;
      domain: string;
      status_key: string;
      label: string;
      sort_order: number;
      is_terminal: boolean;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      domain: string;
      status_key: string;
      label: string;
      sort_order?: number;
      is_terminal?: boolean;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['lifecycle_definitions']['Insert']>;
    Relationships: [];
  };
  lifecycle_transitions: {
    Row: {
      id: string;
      organization_id: string;
      domain: string;
      from_status: string;
      command: string;
      to_status: string;
      is_enabled: boolean;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      domain: string;
      from_status: string;
      command: string;
      to_status: string;
      is_enabled?: boolean;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['lifecycle_transitions']['Insert']>;
    Relationships: [];
  };
  lifecycle_side_effects: {
    Row: {
      id: string;
      organization_id: string;
      domain: string;
      transition_command: string;
      effect_key: string;
      is_enabled: boolean;
      config: Json;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      domain: string;
      transition_command: string;
      effect_key: string;
      is_enabled?: boolean;
      config?: Json;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['lifecycle_side_effects']['Insert']>;
    Relationships: [];
  };
  field_definitions: {
    Row: {
      id: string;
      organization_id: string;
      entity_type: string;
      key: string;
      label: string;
      data_type: string;
      required: boolean;
      placeholder: string | null;
      description: string | null;
      options: Json | null;
      default_value: Json | null;
      sort_order: number;
      is_active: boolean;
      deleted_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      entity_type: string;
      key: string;
      label: string;
      data_type: string;
      required?: boolean;
      placeholder?: string | null;
      description?: string | null;
      options?: Json | null;
      default_value?: Json | null;
      sort_order?: number;
      is_active?: boolean;
      deleted_at?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['field_definitions']['Insert']>;
    Relationships: [];
  };
  income_entries: {
    Row: {
      id: string;
      organization_id: string;
      income_date: string;
      category: string;
      amount: number;
      payment_method: PaymentMethod;
      description: string;
      payer: string | null;
      memo: string | null;
      source_type: string;
      source_id: string | null;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      income_date: string;
      category: string;
      amount: number;
      payment_method?: PaymentMethod;
      description?: string;
      payer?: string | null;
      memo?: string | null;
      source_type?: string;
      source_id?: string | null;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['income_entries']['Insert']>;
    Relationships: [];
  };
  teacher_payroll_settlements: {
    Row: {
      id: string;
      organization_id: string;
      teacher_id: string;
      year_month: string;
      pay_type: string;
      quantity: number;
      rate: number;
      calculated_amount: number;
      adjustment_amount: number;
      adjustment_reason: string | null;
      final_amount: number;
      confirmed_at: string;
      expense_id: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      teacher_id: string;
      year_month: string;
      pay_type: string;
      quantity?: number;
      rate?: number;
      calculated_amount: number;
      adjustment_amount?: number;
      adjustment_reason?: string | null;
      final_amount: number;
      confirmed_at?: string;
      expense_id?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['teacher_payroll_settlements']['Insert']>;
    Relationships: [];
  };
  product_categories: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      parent_id: string | null;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      parent_id?: string | null;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['product_categories']['Insert']>;
    Relationships: [];
  };
  products: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      spec: string | null;
      category_id: string | null;
      product_code: string | null;
      price: number;
      cost: number | null;
      image_url: string | null;
      is_active: boolean;
      safety_stock: number;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      spec?: string | null;
      category_id?: string | null;
      product_code?: string | null;
      price: number;
      cost?: number | null;
      image_url?: string | null;
      is_active?: boolean;
      safety_stock?: number;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['products']['Insert']>;
    Relationships: [];
  };
  product_variants: {
    Row: {
      id: string;
      product_id: string;
      name: string;
      sku: string | null;
      price: number | null;
      cost: number | null;
      is_active: boolean;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      product_id: string;
      name: string;
      sku?: string | null;
      price?: number | null;
      cost?: number | null;
      is_active?: boolean;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['product_variants']['Insert']>;
    Relationships: [];
  };
  inventory: {
    Row: {
      id: string;
      organization_id: string;
      product_id: string | null;
      variant_id: string | null;
      quantity: number;
      stock_location_id: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      product_id?: string | null;
      variant_id?: string | null;
      quantity?: number;
      stock_location_id: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['inventory']['Insert']>;
    Relationships: [];
  };
  stock_locations: {
    Row: {
      id: string;
      organization_id: string;
      name: string;
      code: string;
      department_id: string | null;
      is_active: boolean;
      metadata: Record<string, unknown>;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      name: string;
      code: string;
      department_id?: string | null;
      is_active?: boolean;
      metadata?: Record<string, unknown>;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['stock_locations']['Insert']>;
    Relationships: [];
  };
  stock_movements: {
    Row: {
      id: string;
      organization_id: string;
      product_id: string | null;
      variant_id: string | null;
      movement_type: Database['core']['Enums']['stock_movement_type'];
      quantity: number;
      reference_type: string | null;
      reference_id: string | null;
      reason: string | null;
      lot_number: string | null;
      expiry_date: string | null;
      stock_location_id: string | null;
      source_location_id: string | null;
      destination_location_id: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      product_id?: string | null;
      variant_id?: string | null;
      movement_type: Database['core']['Enums']['stock_movement_type'];
      quantity: number;
      reference_type?: string | null;
      reference_id?: string | null;
      reason?: string | null;
      lot_number?: string | null;
      expiry_date?: string | null;
      stock_location_id?: string | null;
      source_location_id?: string | null;
      destination_location_id?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['stock_movements']['Insert']>;
    Relationships: [];
  };
  stock_lots: {
    Row: {
      id: string;
      organization_id: string;
      product_id: string;
      variant_id: string | null;
      lot_number: string;
      expiry_date: string | null;
      quantity: number;
      location_name: string | null;
      stock_location_id: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      product_id: string;
      variant_id?: string | null;
      lot_number: string;
      expiry_date?: string | null;
      quantity?: number;
      location_name?: string | null;
      stock_location_id?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['stock_lots']['Insert']>;
    Relationships: [
      {
        foreignKeyName: 'stock_lots_organization_id_fkey';
        columns: ['organization_id'];
        referencedRelation: 'organizations';
        referencedColumns: ['id'];
      },
      {
        foreignKeyName: 'stock_lots_product_id_fkey';
        columns: ['product_id'];
        referencedRelation: 'products';
        referencedColumns: ['id'];
      },
    ];
  };
  sales: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string | null;
      total_amount: number;
      points_used: number;
      payment_method: PaymentMethod;
      status: SaleStatus;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id?: string | null;
      total_amount?: number;
      points_used?: number;
      payment_method?: PaymentMethod;
      status?: SaleStatus;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['sales']['Insert']>;
    Relationships: [];
  };
  sale_items: {
    Row: {
      id: string;
      sale_id: string;
      product_id: string | null;
      variant_id: string | null;
      product_name_snapshot: string;
      quantity: number;
      unit_price: number;
      discount_amount: number;
      line_amount: number;
    };
    Insert: {
      id?: string;
      sale_id: string;
      product_id?: string | null;
      variant_id?: string | null;
      product_name_snapshot: string;
      quantity: number;
      unit_price: number;
      discount_amount?: number;
      line_amount: number;
    };
    Update: Partial<Database['core']['Tables']['sale_items']['Insert']>;
    Relationships: [];
  };
  sale_returns: {
    Row: {
      id: string;
      organization_id: string;
      sale_id: string;
      total_amount: number;
      reason: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      sale_id: string;
      total_amount?: number;
      reason?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['sale_returns']['Insert']>;
    Relationships: [];
  };
  sale_return_items: {
    Row: {
      id: string;
      sale_return_id: string;
      sale_item_id: string;
      product_id: string | null;
      variant_id: string | null;
      product_name_snapshot: string;
      quantity: number;
      unit_price: number;
      line_amount: number;
    };
    Insert: {
      id?: string;
      sale_return_id: string;
      sale_item_id: string;
      product_id?: string | null;
      variant_id?: string | null;
      product_name_snapshot: string;
      quantity: number;
      unit_price: number;
      line_amount: number;
    };
    Update: Partial<Database['core']['Tables']['sale_return_items']['Insert']>;
    Relationships: [];
  };
  point_accounts: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      balance: number;
      updated_at: string;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      balance?: number;
      updated_at?: string;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['point_accounts']['Insert']>;
    Relationships: [];
  };
  point_transactions: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      type: PointTransactionType;
      amount: number;
      balance_after: number;
      earn_rate_percent: number | null;
      base_amount: number | null;
      reference_type: string | null;
      reference_id: string | null;
      description: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      type: PointTransactionType;
      amount: number;
      balance_after: number;
      earn_rate_percent?: number | null;
      base_amount?: number | null;
      reference_type?: string | null;
      reference_id?: string | null;
      description?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['point_transactions']['Insert']>;
    Relationships: [];
  };
  credit_wallets: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      cash_balance: number;
      bonus_balance: number;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      cash_balance?: number;
      bonus_balance?: number;
      created_at?: string;
      updated_at?: string;
    };
    Update: Partial<Database['core']['Tables']['credit_wallets']['Insert']>;
    Relationships: [];
  };
  credit_transactions: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      wallet_id: string;
      type: 'CHARGE' | 'USE' | 'REFUND';
      amount: number;
      bonus_amount: number;
      balance_after: number;
      description: string | null;
      idempotency_key: string | null;
      created_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      wallet_id: string;
      type: 'CHARGE' | 'USE' | 'REFUND';
      amount: number;
      bonus_amount?: number;
      balance_after: number;
      description?: string | null;
      idempotency_key?: string | null;
      created_at?: string;
    };
    Update: Partial<Database['core']['Tables']['credit_transactions']['Insert']>;
    Relationships: [];
  };
  consultations: {
    Row: {
      id: string;
      organization_id: string;
      customer_id: string;
      staff_id: string | null;
      consultation_date: string;
      type: string;
      content: string | null;
      result: string | null;
      follow_up: string | null;
      next_date: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      customer_id: string;
      staff_id?: string | null;
      consultation_date?: string;
      type?: string;
      content?: string | null;
      result?: string | null;
      follow_up?: string | null;
      next_date?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      customer_id?: string;
      staff_id?: string | null;
      consultation_date?: string;
      type?: string;
      content?: string | null;
      result?: string | null;
      follow_up?: string | null;
      next_date?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  notifications: {
    Row: {
      id: string;
      organization_id: string;
      type: string;
      title: string;
      message: string;
      target_type: string | null;
      target_id: string | null;
      status: NotificationStatus;
      channel: NotificationChannel;
      scheduled_at: string | null;
      sent_at: string | null;
      metadata: Json;
      created_by: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      type: string;
      title: string;
      message: string;
      target_type?: string | null;
      target_id?: string | null;
      status?: NotificationStatus;
      channel?: NotificationChannel;
      scheduled_at?: string | null;
      sent_at?: string | null;
      metadata?: Json;
      created_by?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      type?: string;
      title?: string;
      message?: string;
      target_type?: string | null;
      target_id?: string | null;
      status?: NotificationStatus;
      channel?: NotificationChannel;
      scheduled_at?: string | null;
      sent_at?: string | null;
      metadata?: Json;
      created_by?: string | null;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
  availability_rules: {
    Row: {
      id: string;
      organization_id: string;
      staff_id: string | null;
      day_of_week: number;
      start_time: string;
      end_time: string;
      slot_minutes: number;
      title: string;
      max_capacity: number;
      is_active: boolean;
      metadata: Json;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id?: string;
      organization_id: string;
      staff_id?: string | null;
      day_of_week: number;
      start_time: string;
      end_time: string;
      slot_minutes?: number;
      title?: string;
      max_capacity?: number;
      is_active?: boolean;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Update: {
      id?: string;
      organization_id?: string;
      staff_id?: string | null;
      day_of_week?: number;
      start_time?: string;
      end_time?: string;
      slot_minutes?: number;
      title?: string;
      max_capacity?: number;
      is_active?: boolean;
      metadata?: Json;
      created_at?: string;
      updated_at?: string;
    };
    Relationships: [];
  };
}
