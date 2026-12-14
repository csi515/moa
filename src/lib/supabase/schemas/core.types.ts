import type { CoreTablesA } from './core.tables.a.types';
import type { CoreTablesB } from './core.tables.b.types';
import type { CoreEnums, CoreFunctions } from './core.routines.types';

export type CoreTables = CoreTablesA & CoreTablesB;

export interface CoreDatabaseSchema {
  Tables: CoreTables;
  Views: Record<string, never>;
  Functions: CoreFunctions;
  Enums: CoreEnums;
  CompositeTypes: Record<string, never>;
}
