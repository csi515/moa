import type { Database } from '../database.types';
import type { PlatformBillingStatus, PlatformFeatureKey } from './shared.types';

export interface PlatformDatabaseSchema {
  Tables: {
    plans: {
      Row: {
        id: string;
        code: string;
        name: string;
        description: string | null;
        is_active: boolean;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        code: string;
        name: string;
        description?: string | null;
        is_active?: boolean;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['platform']['Tables']['plans']['Insert']>;
      Relationships: [];
    };
    feature_entitlements: {
      Row: {
        id: string;
        plan_id: string;
        feature_key: PlatformFeatureKey;
        enabled: boolean;
        created_at: string;
      };
      Insert: {
        id?: string;
        plan_id: string;
        feature_key: PlatformFeatureKey;
        enabled?: boolean;
        created_at?: string;
      };
      Update: Partial<Database['platform']['Tables']['feature_entitlements']['Insert']>;
      Relationships: [
        {
          foreignKeyName: 'feature_entitlements_plan_id_fkey';
          columns: ['plan_id'];
          referencedRelation: 'plans';
          referencedColumns: ['id'];
        },
      ];
    };
    subscriptions: {
      Row: {
        id: string;
        organization_id: string;
        plan_id: string;
        billing_status: PlatformBillingStatus;
        starts_at: string;
        ends_at: string | null;
        canceled_at: string | null;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        plan_id: string;
        billing_status?: PlatformBillingStatus;
        starts_at?: string;
        ends_at?: string | null;
        canceled_at?: string | null;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['platform']['Tables']['subscriptions']['Insert']>;
      Relationships: [
        {
          foreignKeyName: 'subscriptions_organization_id_fkey';
          columns: ['organization_id'];
          referencedRelation: 'organizations';
          referencedColumns: ['id'];
        },
        {
          foreignKeyName: 'subscriptions_plan_id_fkey';
          columns: ['plan_id'];
          referencedRelation: 'plans';
          referencedColumns: ['id'];
        },
      ];
    };
    subscription_items: {
      Row: {
        id: string;
        organization_id: string;
        subscription_id: string;
        feature_key: PlatformFeatureKey;
        enabled: boolean;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        subscription_id: string;
        feature_key: PlatformFeatureKey;
        enabled: boolean;
        created_at?: string;
        updated_at?: string;
      };
      Update: Partial<Database['platform']['Tables']['subscription_items']['Insert']>;
      Relationships: [
        {
          foreignKeyName: 'subscription_items_organization_id_fkey';
          columns: ['organization_id'];
          referencedRelation: 'organizations';
          referencedColumns: ['id'];
        },
        {
          foreignKeyName: 'subscription_items_subscription_id_fkey';
          columns: ['subscription_id'];
          referencedRelation: 'subscriptions';
          referencedColumns: ['id'];
        },
      ];
    };
  };
  Views: Record<string, never>;
  Functions: {
    is_feature_enabled: {
      Args: { p_organization_id: string; p_feature_key: string };
      Returns: boolean;
    };
  };
  Enums: Record<string, never>;
  CompositeTypes: Record<string, never>;
}
