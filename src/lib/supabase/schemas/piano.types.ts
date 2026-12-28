import type { Database } from '../database.types';
import type { Json, PaymentMethod, CurriculumProgressStatus, AssignmentStatus, AchievementType, LearningReportStatus, PianoAttendanceStatus, PianoInventoryTransactionType, PianoTextbookPaymentStatus } from './shared.types';

export interface PianoDatabaseSchema {
  Tables: {
    song_progress: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        book_name: string;
        song_title: string;
        status: string;
        stamps_awarded: number;
        requested_at: string;
        approved_at: string | null;
        approved_by: string | null;
        memo: string | null;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        book_name: string;
        song_title: string;
        status?: string;
        stamps_awarded?: number;
        requested_at?: string;
        approved_at?: string | null;
        approved_by?: string | null;
        memo?: string | null;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['song_progress']['Insert']>;
      Relationships: [];
    };
    customers: {
      Row: {
        customer_id: string;
        organization_id: string;
        student_number: string;
        gender: string;
        birth_date: string | null;
        school: string | null;
        grade: string | null;
        level: string;
        current_textbook_id: string | null;
        tuition_fee: number;
        payment_day: number;
        teacher_id: string | null;
        join_date: string | null;
        leave_date: string | null;
        special_notes: string | null;
        avatar_color: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        customer_id: string;
        organization_id: string;
        student_number?: string;
        gender?: string;
        birth_date?: string | null;
        school?: string | null;
        grade?: string | null;
        level?: string;
        current_textbook_id?: string | null;
        tuition_fee?: number;
        payment_day?: number;
        teacher_id?: string | null;
        join_date?: string | null;
        leave_date?: string | null;
        special_notes?: string | null;
        avatar_color?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['customers']['Insert']>;
      Relationships: [];
    };
    class_members: {
      Row: {
        organization_id: string;
        service_id: string;
        customer_id: string;
        created_at: string;
      };
      Insert: {
        organization_id: string;
        service_id: string;
        customer_id: string;
        created_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['class_members']['Insert']>;
      Relationships: [];
    };
    attendance: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        service_id: string | null;
        attendance_date: string;
        status: PianoAttendanceStatus;
        absent_reason: string | null;
        make_up_required: boolean;
        make_up_date: string | null;
        memo: string | null;
        created_by: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        service_id?: string | null;
        attendance_date: string;
        status?: PianoAttendanceStatus;
        absent_reason?: string | null;
        make_up_required?: boolean;
        make_up_date?: string | null;
        memo?: string | null;
        created_by?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['attendance']['Insert']>;
      Relationships: [];
    };
    lesson_records: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        staff_id: string | null;
        service_id: string | null;
        lesson_date: string;
        song_title: string;
        progress: string | null;
        lesson_content: string | null;
        strengths: string | null;
        weaknesses: string | null;
        homework: string | null;
        next_plan: string | null;
        teacher_notes: string | null;
        memo: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        staff_id?: string | null;
        service_id?: string | null;
        lesson_date: string;
        song_title?: string;
        progress?: string | null;
        lesson_content?: string | null;
        strengths?: string | null;
        weaknesses?: string | null;
        homework?: string | null;
        next_plan?: string | null;
        teacher_notes?: string | null;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['lesson_records']['Insert']>;
      Relationships: [];
    };
    practice_records: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        practice_date: string;
        minutes: number;
        song_title: string;
        textbook: string | null;
        page: string | null;
        homework: string | null;
        teacher_evaluation: string | null;
        difficulty_part: string | null;
        next_assignment: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        practice_date: string;
        minutes?: number;
        song_title?: string;
        textbook?: string | null;
        page?: string | null;
        homework?: string | null;
        teacher_evaluation?: string | null;
        difficulty_part?: string | null;
        next_assignment?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['practice_records']['Insert']>;
      Relationships: [];
    };
    textbooks: {
      Row: {
        id: string;
        organization_id: string;
        title: string;
        publisher: string;
        author: string | null;
        isbn: string | null;
        level: string;
        sale_price: number;
        cost_price: number;
        stock: number;
        min_stock: number;
        is_for_sale: boolean;
        memo: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        title: string;
        publisher?: string;
        author?: string | null;
        isbn?: string | null;
        level?: string;
        sale_price?: number;
        cost_price?: number;
        stock?: number;
        min_stock?: number;
        is_for_sale?: boolean;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['textbooks']['Insert']>;
      Relationships: [];
    };
    textbook_sales: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        textbook_id: string;
        sale_date: string;
        quantity: number;
        unit_price: number;
        discount: number;
        total_amount: number;
        paid_amount: number;
        status: PianoTextbookPaymentStatus;
        payment_method: PaymentMethod | null;
        memo: string | null;
        staff_id: string | null;
        /** Core sales.id 연결 (nullable) */
        core_sale_id: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        textbook_id: string;
        sale_date?: string;
        quantity?: number;
        unit_price?: number;
        discount?: number;
        total_amount?: number;
        paid_amount?: number;
        status?: PianoTextbookPaymentStatus;
        payment_method?: PaymentMethod | null;
        memo?: string | null;
        staff_id?: string | null;
        core_sale_id?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['textbook_sales']['Insert']>;
      Relationships: [];
    };
    textbook_payments: {
      Row: {
        id: string;
        organization_id: string;
        textbook_sale_id: string;
        payment_date: string;
        amount: number;
        payment_method: PaymentMethod;
        memo: string | null;
        receipt_number: string | null;
        metadata: Json;
        created_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        textbook_sale_id: string;
        payment_date?: string;
        amount: number;
        payment_method?: PaymentMethod;
        memo?: string | null;
        receipt_number?: string | null;
        metadata?: Json;
        created_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['textbook_payments']['Insert']>;
      Relationships: [];
    };
    textbook_inventory_transactions: {
      Row: {
        id: string;
        organization_id: string;
        textbook_id: string;
        transaction_type: PianoInventoryTransactionType;
        quantity: number;
        previous_stock: number;
        current_stock: number;
        reference_id: string | null;
        transaction_date: string;
        memo: string | null;
        metadata: Json;
        created_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        textbook_id: string;
        transaction_type: PianoInventoryTransactionType;
        quantity: number;
        previous_stock?: number;
        current_stock?: number;
        reference_id?: string | null;
        transaction_date?: string;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['textbook_inventory_transactions']['Insert']>;
      Relationships: [];
    };
    songs: {
      Row: {
        id: string;
        organization_id: string;
        title: string;
        composer: string;
        difficulty: string;
        genre: string;
        related_textbook: string | null;
        memo: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        title: string;
        composer?: string;
        difficulty?: string;
        genre?: string;
        related_textbook?: string | null;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['songs']['Insert']>;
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
      Update: Partial<Database['piano']['Tables']['expenses']['Insert']>;
      Relationships: [];
    };
    events: {
      Row: {
        id: string;
        organization_id: string;
        title: string;
        start_date: string;
        end_date: string | null;
        event_type: string;
        description: string | null;
        color: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        title: string;
        start_date: string;
        end_date?: string | null;
        event_type?: string;
        description?: string | null;
        color?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['events']['Insert']>;
      Relationships: [];
    };
    performance_videos: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        title: string;
        youtube_url: string;
        recorded_date: string | null;
        event_type: string;
        song_title: string | null;
        memo: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        title: string;
        youtube_url: string;
        recorded_date?: string | null;
        event_type?: string;
        song_title?: string | null;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['performance_videos']['Insert']>;
      Relationships: [];
    };
    curriculum_levels: {
      Row: {
        id: string;
        organization_id: string;
        name: string;
        sort_order: number;
        description: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        name: string;
        sort_order?: number;
        description?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['curriculum_levels']['Insert']>;
      Relationships: [];
    };
    curriculum_items: {
      Row: {
        id: string;
        organization_id: string;
        level_id: string;
        song_id: string | null;
        title: string;
        sort_order: number;
        required: boolean;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        level_id: string;
        song_id?: string | null;
        title: string;
        sort_order?: number;
        required?: boolean;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['curriculum_items']['Insert']>;
      Relationships: [];
    };
    student_curriculum_progress: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        curriculum_item_id: string;
        status: CurriculumProgressStatus;
        completed_at: string | null;
        notes: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        curriculum_item_id: string;
        status?: CurriculumProgressStatus;
        completed_at?: string | null;
        notes?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['student_curriculum_progress']['Insert']>;
      Relationships: [];
    };
    weekly_assignments: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        staff_id: string | null;
        week_start: string;
        title: string | null;
        status: AssignmentStatus;
        teacher_notes: string | null;
        parent_notes: string | null;
        due_date: string | null;
        published_at: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        staff_id?: string | null;
        week_start: string;
        title?: string | null;
        status?: AssignmentStatus;
        teacher_notes?: string | null;
        parent_notes?: string | null;
        due_date?: string | null;
        published_at?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['weekly_assignments']['Insert']>;
      Relationships: [];
    };
    assignment_items: {
      Row: {
        id: string;
        assignment_id: string;
        organization_id: string;
        song_title: string;
        target_minutes: number | null;
        instructions: string;
        sort_order: number;
        parent_confirmed: boolean;
        parent_confirmed_at: string | null;
        completed: boolean;
        completed_at: string | null;
        metadata: Json;
        created_at: string;
      };
      Insert: {
        id?: string;
        assignment_id: string;
        organization_id: string;
        song_title: string;
        target_minutes?: number | null;
        instructions?: string;
        sort_order?: number;
        parent_confirmed?: boolean;
        parent_confirmed_at?: string | null;
        completed?: boolean;
        completed_at?: string | null;
        metadata?: Json;
        created_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['assignment_items']['Insert']>;
      Relationships: [];
    };
    achievements: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        type: AchievementType;
        title: string;
        event_date: string | null;
        result: string | null;
        level_label: string | null;
        song_title: string | null;
        certificate_url: string | null;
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
        type: AchievementType;
        title: string;
        event_date?: string | null;
        result?: string | null;
        level_label?: string | null;
        song_title?: string | null;
        certificate_url?: string | null;
        staff_id?: string | null;
        memo?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['achievements']['Insert']>;
      Relationships: [];
    };
    learning_reports: {
      Row: {
        id: string;
        organization_id: string;
        customer_id: string;
        staff_id: string | null;
        year_month: string;
        status: LearningReportStatus;
        summary: string | null;
        strengths: string | null;
        improvements: string | null;
        goals_next_month: string | null;
        attendance_rate: number | null;
        practice_minutes: number | null;
        lessons_count: number | null;
        songs_completed: number | null;
        published_at: string | null;
        metadata: Json;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        customer_id: string;
        staff_id?: string | null;
        year_month: string;
        status?: LearningReportStatus;
        summary?: string | null;
        strengths?: string | null;
        improvements?: string | null;
        goals_next_month?: string | null;
        attendance_rate?: number | null;
        practice_minutes?: number | null;
        lessons_count?: number | null;
        songs_completed?: number | null;
        published_at?: string | null;
        metadata?: Json;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['piano']['Tables']['learning_reports']['Insert']>;
      Relationships: [];
    };
  };
  Views: Record<string, never>;
  Functions: {
    approve_song_progress: {
      Args: {
        p_progress_id: string;
        p_stamps?: number | null;
      };
      Returns: boolean;
    };
    approve_song_progress_bulk: {
      Args: {
        p_progress_ids: string[];
        p_stamps?: number | null;
      };
      Returns: number;
    };
    attendance_class_key: {
      Args: {
        p_service_id: string;
        p_metadata: Json;
      };
      Returns: string;
    };
    grant_song_stamp_direct: {
      Args: {
        p_org_id: string;
        p_customer_id: string;
        p_book_name: string;
        p_song_title: string;
        p_stamps?: number | null;
      };
      Returns: string;
    };
    request_song_completion: {
      Args: {
        p_org_id: string;
        p_customer_id: string;
        p_book_name: string;
        p_song_title: string;
        p_memo?: string | null;
      };
      Returns: string;
    };
    update_attendance_status_with_pass: {
      Args: {
        p_organization_id: string;
        p_attendance_id: string | null;
        p_customer_id: string;
        p_service_id: string;
        p_attendance_date: string;
        p_new_status: string;
        p_apply_pass?: boolean | null;
        p_student_name?: string | null;
        p_class_name?: string | null;
        p_created_by?: string | null;
        p_memo?: string | null;
        p_absent_reason?: string | null;
      };
      Returns: Json;
    };
  };
  Enums: {
    attendance_status: PianoAttendanceStatus;
    inventory_transaction_type: PianoInventoryTransactionType;
    textbook_payment_status: PianoTextbookPaymentStatus;
  };
  CompositeTypes: Record<string, never>;
}
