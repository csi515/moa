import type { Database } from '../database.types';
import type { Json, BathVisitStatus, BathRoomType, BathFloorType, BathServiceCategory, BathBookingKind, BathBookingStatus } from './shared.types';

export interface BathDatabaseSchema {
  Tables: {
    visits: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        check_in_at: string;
        check_out_at: string | null;
        status: BathVisitStatus;
        entry_product_id: string | null;
        pass_id: string | null;
        locker_id: string | null;
        room_reservation_id: string | null;
        staff_id: string | null;
        memo: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        check_in_at?: string;
        check_out_at?: string | null;
        status?: BathVisitStatus;
        entry_product_id?: string | null;
        pass_id?: string | null;
        locker_id?: string | null;
        room_reservation_id?: string | null;
        staff_id?: string | null;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['visits']['Insert']>;
      Relationships: [];
    };
    rooms: {
      Row: {
        id: string;
        organization_id: string;
        resource_id: string;
        room_number: string;
        name: string;
        room_type: BathRoomType;
        floor_type: BathFloorType;
        capacity: number;
        bathtub_count: number;
        has_scrub_station: boolean;
        has_shower: boolean;
        has_toilet: boolean;
        base_price: number;
        active: boolean;
        sort_order: number;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        resource_id: string;
        room_number: string;
        name: string;
        room_type: BathRoomType;
        floor_type: BathFloorType;
        capacity: number;
        bathtub_count?: number;
        has_scrub_station?: boolean;
        has_shower?: boolean;
        has_toilet?: boolean;
        base_price?: number;
        active?: boolean;
        sort_order?: number;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['rooms']['Insert']>;
      Relationships: [];
    };
    services: {
      Row: {
        id: string;
        organization_id: string;
        name: string;
        category: BathServiceCategory;
        duration_minutes: number;
        base_price: number;
        requires_staff: boolean;
        requires_resource: boolean;
        product_id: string | null;
        active: boolean;
        sort_order: number;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        name: string;
        category: BathServiceCategory;
        duration_minutes: number;
        base_price?: number;
        requires_staff?: boolean;
        requires_resource?: boolean;
        product_id?: string | null;
        active?: boolean;
        sort_order?: number;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['services']['Insert']>;
      Relationships: [];
    };
    service_resources: {
      Row: {
        organization_id: string;
        service_id: string;
        resource_id: string;
        created_at: string;
      };
      Insert: {
        organization_id: string;
        service_id: string;
        resource_id: string;
        created_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['service_resources']['Insert']>;
      Relationships: [];
    };
    service_staff: {
      Row: {
        organization_id: string;
        service_id: string;
        staff_id: string;
        created_at: string;
      };
      Insert: {
        organization_id: string;
        service_id: string;
        staff_id: string;
        created_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['service_staff']['Insert']>;
      Relationships: [];
    };
    bookings: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        reservation_id: string;
        staff_reservation_id: string | null;
        service_id: string | null;
        resource_id: string;
        staff_id: string | null;
        room_id: string | null;
        kind: BathBookingKind;
        starts_at: string;
        ends_at: string;
        status: BathBookingStatus;
        memo: string | null;
        idempotency_key: string;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        reservation_id: string;
        staff_reservation_id?: string | null;
        service_id?: string | null;
        resource_id: string;
        staff_id?: string | null;
        room_id?: string | null;
        kind: BathBookingKind;
        starts_at: string;
        ends_at: string;
        status?: BathBookingStatus;
        memo?: string | null;
        idempotency_key: string;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['bath']['Tables']['bookings']['Insert']>;
      Relationships: [];
    };
  };
  Views: Record<string, never>;
  Functions: {
    request_song_completion: {
      Args: {
        p_org_id: string;
        p_customer_id: string;
        p_book_name: string;
        p_song_title: string;
        p_memo?: string;
      };
      Returns: string;
    };
    approve_song_progress: {
      Args: {
        p_progress_id: string;
        p_stamps?: number;
      };
      Returns: boolean;
    };
    approve_song_progress_bulk: {
      Args: {
        p_progress_ids: string;
        p_stamps?: number;
      };
      Returns: number;
    };
    grant_song_stamp_direct: {
      Args: {
        p_org_id: string;
        p_customer_id: string;
        p_book_name: string;
        p_song_title: string;
        p_stamps?: number;
      };
      Returns: string;
    };
    update_attendance_status_with_pass: {
      Args: {
        p_organization_id: string;
        p_attendance_id: string;
        p_customer_id: string;
        p_service_id: string;
        p_attendance_date: string;
        p_new_status: string;
        p_apply_pass?: boolean;
        p_student_name?: string;
        p_class_name?: string;
        p_created_by?: string;
        p_memo?: string;
        p_absent_reason?: string;
      };
      Returns: Json;
    };
    check_in_visit: {
      Args: {
        p_organization_id: string;
        p_customer_id: string;
        p_staff_id?: string | null;
        p_entry_product_id?: string | null;
        p_pass_id?: string | null;
        p_locker_id?: string | null;
        p_room_reservation_id?: string | null;
        p_memo?: string | null;
        p_metadata?: Json;
      };
      Returns: Json;
    };
    check_out_visit: {
      Args: { p_organization_id: string; p_visit_id: string };
      Returns: Json;
    };
    cancel_visit: {
      Args: { p_organization_id: string; p_visit_id: string };
      Returns: Json;
    };
    upsert_room: {
      Args: {
        p_organization_id: string;
        p_room_number: string;
        p_name: string;
        p_room_type: BathRoomType;
        p_floor_type: BathFloorType;
        p_capacity: number;
        p_id?: string | null;
        p_bathtub_count?: number;
        p_has_scrub_station?: boolean;
        p_has_shower?: boolean;
        p_has_toilet?: boolean;
        p_base_price?: number;
        p_active?: boolean;
        p_sort_order?: number;
        p_metadata?: Json;
      };
      Returns: Json;
    };
    set_room_active: {
      Args: { p_organization_id: string; p_room_id: string; p_active: boolean };
      Returns: Json;
    };
    delete_room: {
      Args: { p_organization_id: string; p_room_id: string };
      Returns: Json;
    };
    upsert_service: {
      Args: {
        p_organization_id: string;
        p_name: string;
        p_category: BathServiceCategory;
        p_duration_minutes: number;
        p_id?: string | null;
        p_base_price?: number;
        p_requires_staff?: boolean;
        p_requires_resource?: boolean;
        p_product_id?: string | null;
        p_active?: boolean;
        p_sort_order?: number;
        p_metadata?: Json;
      };
      Returns: Json;
    };
    set_service_active: {
      Args: { p_organization_id: string; p_service_id: string; p_active: boolean };
      Returns: Json;
    };
    delete_service: {
      Args: { p_organization_id: string; p_service_id: string };
      Returns: Json;
    };
    set_service_resources: {
      Args: {
        p_organization_id: string;
        p_service_id: string;
        p_resource_ids: string[];
      };
      Returns: Json;
    };
    set_service_staff: {
      Args: {
        p_organization_id: string;
        p_service_id: string;
        p_staff_ids: string[];
      };
      Returns: Json;
    };
    create_booking: {
      Args: {
        p_organization_id: string;
        p_customer_id: string;
        p_resource_id: string;
        p_starts_at: string;
        p_ends_at: string;
        p_service_id?: string | null;
        p_staff_id?: string | null;
        p_room_id?: string | null;
        p_memo?: string | null;
        p_idempotency_key?: string | null;
      };
      Returns: Json;
    };
    cancel_booking: {
      Args: { p_organization_id: string; p_booking_id: string };
      Returns: Json;
    };
    set_booking_status: {
      Args: {
        p_organization_id: string;
        p_booking_id: string;
        p_status: BathBookingStatus;
      };
      Returns: Json;
    };
    assert_service_access: {
      Args: {
        p_organization_id: string;
        p_service_id: string;
      };
      Returns: string;
    };
    booking_payload: {
      Args: {
        p_booking: string;
      };
      Returns: Json;
    };
    cancel_reservation_if_open: {
      Args: {
        p_reservation_id: string;
      };
      Returns: undefined;
    };
    ensure_staff_resource: {
      Args: {
        p_organization_id: string;
        p_staff_id: string;
      };
      Returns: string;
    };
    resolve_booking_kind: {
      Args: {
        p_service_id: string;
        p_room_id: string;
      };
      Returns: string;
    };
    room_to_json: {
      Args: {
        p_room: string;
      };
      Returns: Json;
    };
    service_payload: {
      Args: {
        p_service: string;
      };
      Returns: Json;
    };
    sync_room_resource: {
      Args: {
        p_organization_id: string;
        p_resource_id: string;
        p_room_number: string;
        p_name: string;
        p_capacity: number;
        p_active: boolean;
      };
      Returns: string;
    };
    visit_to_json: {
      Args: {
        p_visit: string;
        p_action: string;
      };
      Returns: Json;
    };
  };
  Enums: {
    visit_status: BathVisitStatus;
    room_type: BathRoomType;
    floor_type: BathFloorType;
    service_category: BathServiceCategory;
    booking_kind: BathBookingKind;
  };
  CompositeTypes: Record<string, never>;
}
