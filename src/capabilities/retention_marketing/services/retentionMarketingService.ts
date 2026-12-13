import { getCoreClient, isSupabaseConfigured } from '@/lib/supabase';
import type { DispatchHistoryItem, MessageTemplate } from '../domain/retentionMarketingEngine';

export interface RetentionPassCandidateRow {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  endDate: string;
  status: string;
}

export async function fetchRetentionMarketingData(orgId: string): Promise<{
  passes: RetentionPassCandidateRow[];
  templates: MessageTemplate[];
  history: DispatchHistoryItem[];
}> {
  if (!orgId || !isSupabaseConfigured()) {
    return { passes: [], templates: [], history: [] };
  }
  const client = getCoreClient();
  const [passRes, tplRes, logRes] = await Promise.all([
    client
      .from('passes')
      .select('id, customer_id, status, expires_at, customer:customers(name, phone)')
      .eq('tenant_id', orgId)
      .eq('status', 'active')
      .not('expires_at', 'is', null),
    client
      .from('retention_templates' as never)
      .select('trigger_type, title, body')
      .eq('organization_id', orgId)
      .eq('is_active', true),
    client
      .from('retention_dispatch_logs' as never)
      .select('customer_id, trigger_type, sent_at')
      .eq('organization_id', orgId)
      .order('sent_at', { ascending: false })
      .limit(100),
  ]);

  const passes: RetentionPassCandidateRow[] =
    !passRes.error && Array.isArray(passRes.data)
      ? passRes.data.map((row: Record<string, unknown>) => {
          const cust = row.customer as { name?: string; phone?: string } | null;
          return {
            id: String(row.id),
            customerId: String(row.customer_id),
            customerName: cust?.name || '고객',
            customerPhone: cust?.phone || '',
            endDate: String(row.expires_at ?? '').slice(0, 10),
            status: String(row.status ?? 'active'),
          };
        })
      : [];

  const templates: MessageTemplate[] =
    !tplRes.error && Array.isArray(tplRes.data)
      ? tplRes.data.map((t: Record<string, unknown>) => ({
          triggerType: String(t.trigger_type) as MessageTemplate['triggerType'],
          title: String(t.title ?? ''),
          body: String(t.body ?? ''),
        }))
      : [];

  const history: DispatchHistoryItem[] =
    !logRes.error && Array.isArray(logRes.data)
      ? logRes.data.map((l: Record<string, unknown>) => ({
          customerId: String(l.customer_id),
          triggerType: String(l.trigger_type) as DispatchHistoryItem['triggerType'],
          sentAt: String(l.sent_at ?? ''),
        }))
      : [];

  return { passes, templates, history };
}

export function isRetentionRemoteEnabled(): boolean {
  return isSupabaseConfigured();
}
