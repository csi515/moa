import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const BUCKET = "dating-verify-docs";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("method not allowed", { status: 405 });
  }
  const expected = Deno.env.get("LIFECYCLE_CRON_SECRET");
  if (!expected || req.headers.get("x-cron-secret") !== expected) {
    return new Response("forbidden", { status: 403 });
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) {
    return new Response("missing supabase env", { status: 500 });
  }

  // 1. Existing pass/invoice expiration batch
  const response = await fetch(`${url}/rest/v1/rpc/batch_expire_passes_and_invoices`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  const expireText = await response.text();

  // 2. Auto-purge expired rotation_dating verification documents across all tenants
  const adminCore = createClient(url, key, { db: { schema: "core" } });
  const adminStorage = createClient(url, key);

  let purgedDocs = 0;
  let purgeErrors = 0;

  const { data: expiredDocs, error: listErr } = await adminCore.rpc(
    "list_all_expired_dating_verify_docs_batch",
    { p_limit: 100 }
  );

  if (!listErr && Array.isArray(expiredDocs)) {
    for (const row of expiredDocs) {
      const storagePath = String(row.verify_doc_url ?? "");
      if (!storagePath) continue;
      const { error: rmErr } = await adminStorage.storage.from(BUCKET).remove([storagePath]);
      if (rmErr) {
        purgeErrors += 1;
        continue;
      }
      const { error: logErr } = await adminCore.rpc("record_dating_verify_doc_purge_service", {
        p_organization_id: row.organization_id,
        p_customer_id: row.customer_id,
        p_retention_days: row.retention_days ?? 30,
        p_reason: "auto_retention_expired",
      });
      if (logErr) {
        purgeErrors += 1;
      } else {
        purgedDocs += 1;
      }
    }
  } else if (listErr) {
    purgeErrors += 1;
  }

  return new Response(
    JSON.stringify({
      lifecycleStatus: response.status,
      lifecycleResult: expireText,
      datingVerifyDocsPurged: purgedDocs,
      datingVerifyDocsErrors: purgeErrors,
    }),
    {
      status: response.ok ? 200 : response.status,
      headers: { "Content-Type": "application/json" },
    }
  );
});
