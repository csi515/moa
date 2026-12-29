import { getCoreClient } from '@/lib/supabase';
import type { ParentStudentLink } from '@/core/parent/types';
import { getStorageAdapter } from '@/services/adapters';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { linkToRow } from '@/services/adapters/sync/parentLinkEntityMappers';

/** 조직 전체 parent_student_links 동기화 (storage → Supabase) */
export async function syncAllParentStudentLinks(organizationId: string): Promise<void> {
  const client = getCoreClient();
  const adapter = getStorageAdapter();

  if (adapter.flushPersist) {
    await adapter.flushPersist([STORAGE_KEYS.STUDENTS, STORAGE_KEYS.PARENTS]);
  }

  const links = adapter.getItem<ParentStudentLink[]>(STORAGE_KEYS.PARENT_STUDENT_LINKS, []);
  const rows = links.map((l) => linkToRow(l, organizationId));

  const { error: replaceError } = await client.rpc('replace_org_parent_student_links', {
    p_org_id: organizationId,
    p_links: rows,
  });
  if (replaceError) throw replaceError;
}
