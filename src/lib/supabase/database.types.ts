/**
 * Supabase schema snapshot (Database / Json / enum unions).
 * 스키마별 상세 정의: ./schemas/{core,piano,bath,platform}.types.ts
 * 앱 헬퍼(Organization, ReservationRow 등)는 database.aliases.ts.
 * 생성: npm run supabase:types  → database.generated.ts
 * 검증: npm run check:db-types
 */

import type { CoreDatabaseSchema } from './schemas/core.types';
import type { PianoDatabaseSchema } from './schemas/piano.types';
import type { BathDatabaseSchema } from './schemas/bath.types';
import type { PlatformDatabaseSchema } from './schemas/platform.types';

export * from './schemas/shared.types';
export type { CoreDatabaseSchema, PianoDatabaseSchema, BathDatabaseSchema, PlatformDatabaseSchema };

export interface Database {
  core: CoreDatabaseSchema;
  piano: PianoDatabaseSchema;
  bath: BathDatabaseSchema;
  platform: PlatformDatabaseSchema;
}

export type {
  AuditLogRow,
  AvailabilityOverrideRow,
  AvailabilityRuleRow,
  Consultation,
  CoreTables,
  Customer,
  CustomerContact,
  IdempotencyKeyRow,
  LocationRow,
  MyReservationRpcRow,
  Notification,
  Organization,
  OrganizationMember,
  OrganizationReservationRpcRow,
  OutboxEventRow,
  Payment,
  PaymentTransaction,
  PlatformFeatureEntitlementRow,
  PlatformPlanRow,
  PlatformSubscriptionItemRow,
  PlatformSubscriptionRow,
  PointAccountRow,
  PointTransactionRow,
  Profile,
  ReservationRow,
  SaleItemRow,
  SaleRow,
  Schedule,
  Service,
  SessionPassRow,
  Staff,
} from './database.aliases';

