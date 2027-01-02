import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { resolveCorsHeaders } from "../_shared/cors.ts";
import {
  ALLOWED_DOCUMENT_MIME_TO_EXT,
  DOCUMENT_MAX_FILE_BYTES,
  hasValidMagicBytes,
} from "../_shared/fileValidation.ts";

/**
 * 로테이션 소개팅 비로그인 신청자 증빙 서류 1회용 Signed Upload URL 발급 및 확정 프록시.
 *
 * 보안 원칙:
 * - storage.objects(dating-verify-docs)에 anon 권한을 열지 않습니다.
 * - CORS는 _shared/cors.ts (ALLOWED_ORIGINS 화이트리스트)로 제한합니다.
 * - init 시 고객 폴더 내 누적 업로드 횟수를 제한(최대 5회)해 남용을 차단합니다.
 * - confirm 시 실제 버킷 객체 존재 + 크기(<=10MB) + 매직 바이트 시그니처(JPG/PNG/WebP/PDF)를
 *   검증하며, 불일치 시 즉시 객체를 삭제합니다.
 */

const BUCKET = "dating-verify-docs";
const MAX_FILE_BYTES = DOCUMENT_MAX_FILE_BYTES;
const MAX_UPLOADS_PER_CUSTOMER = 5;
const UPLOAD_ALLOWED_STATUSES = new Set(["pending", "waitlist", "approved"]);
const ALLOWED_MIME_TO_EXT = ALLOWED_DOCUMENT_MIME_TO_EXT;
const SAFE_PATH_RE = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9]+_[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/i;

interface UploadRequestPayload {
  action?: "init" | "confirm";
  accessToken?: string;
  contentType?: string;
  fileSize?: number;
  path?: string;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = resolveCorsHeaders(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ success: false, error: "METHOD_NOT_ALLOWED" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return json({ success: false, error: "SERVER_MISCONFIGURED" }, 503);
    }

    const body = (await req.json()) as UploadRequestPayload;
    const accessToken = String(body.accessToken ?? "").trim();
    const action = body.action;

    if (accessToken.length < 16) {
      return json({ success: false, error: "INVALID_TOKEN" }, 401);
    }
    if (action !== "init" && action !== "confirm") {
      return json({ success: false, error: "INVALID_ACTION" }, 400);
    }

    const adminCore = createClient(supabaseUrl, serviceRoleKey, {
      db: { schema: "core" },
    });
    const adminStorage = createClient(supabaseUrl, serviceRoleKey);

    const { data: appRow, error: appErr } = await adminCore
      .from("dating_applications")
      .select("id, organization_id, customer_id, status")
      .eq("access_token", accessToken)
      .maybeSingle();

    if (appErr || !appRow) {
      return json({ success: false, error: "INVALID_TOKEN" }, 403);
    }
    if (!UPLOAD_ALLOWED_STATUSES.has(String(appRow.status))) {
      return json({ success: false, error: "UPLOAD_NOT_ALLOWED_FOR_STATUS" }, 403);
    }

    const { data: custRow, error: custErr } = await adminCore
      .from("dating_customers")
      .select("id, is_blacklisted, verify_doc_url")
      .eq("id", appRow.customer_id)
      .eq("organization_id", appRow.organization_id)
      .maybeSingle();

    if (custErr || !custRow) {
      return json({ success: false, error: "CUSTOMER_NOT_FOUND" }, 404);
    }
    if (custRow.is_blacklisted) {
      return json({ success: false, error: "BLACKLISTED_CUSTOMER" }, 403);
    }

    const folder = `${appRow.organization_id}/${appRow.customer_id}`;

    if (action === "init") {
      const contentType = String(body.contentType ?? "").trim().toLowerCase();
      const ext = ALLOWED_MIME_TO_EXT[contentType];
      if (!ext) {
        return json({ success: false, error: "UNSUPPORTED_FILE_TYPE" }, 400);
      }

      const fileSize = Number(body.fileSize ?? 0);
      if (!Number.isFinite(fileSize) || fileSize <= 0 || fileSize > MAX_FILE_BYTES) {
        return json({ success: false, error: "FILE_SIZE_OUT_OF_RANGE" }, 400);
      }

      const { data: existingFiles } = await adminStorage.storage
        .from(BUCKET)
        .list(folder, { limit: MAX_UPLOADS_PER_CUSTOMER + 1 });
      if ((existingFiles?.length ?? 0) >= MAX_UPLOADS_PER_CUSTOMER) {
        return json({ success: false, error: "UPLOAD_RATE_LIMITED" }, 429);
      }

      const path = `${folder}/${Date.now()}_${crypto.randomUUID()}.${ext}`;
      const { data: signed, error: signErr } = await adminStorage.storage
        .from(BUCKET)
        .createSignedUploadUrl(path);

      if (signErr || !signed?.token || !signed?.signedUrl) {
        console.error("createSignedUploadUrl failed:", signErr);
        return json({ success: false, error: "SIGN_UPLOAD_FAILED" }, 500);
      }

      return json({
        success: true,
        path: signed.path || path,
        token: signed.token,
        signedUrl: signed.signedUrl,
      });
    }

    const path = String(body.path ?? "").trim();
    if (!path.startsWith(`${folder}/`) || path.includes("..") || !SAFE_PATH_RE.test(path)) {
      return json({ success: false, error: "INVALID_PATH" }, 400);
    }

    const fileName = path.slice(folder.length + 1);
    const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
    const { data: listed, error: listErr } = await adminStorage.storage
      .from(BUCKET)
      .list(folder, { search: fileName, limit: 5 });
    const targetObj = listed?.find((obj) => obj.name === fileName);

    if (listErr || !targetObj) {
      return json({ success: false, error: "UPLOAD_OBJECT_NOT_FOUND" }, 400);
    }

    // Re-check actual stored size + magic-byte signature (fail-closed) to reject spoofed MIME uploads.
    const actualSize = Number((targetObj.metadata as Record<string, unknown> | null)?.size ?? 0);
    if (!Number.isFinite(actualSize) || actualSize <= 0 || actualSize > MAX_FILE_BYTES) {
      await adminStorage.storage.from(BUCKET).remove([path]).catch(() => undefined);
      return json({ success: false, error: "FILE_SIZE_OUT_OF_RANGE" }, 400);
    }

    const { data: signedRead, error: readSignErr } = await adminStorage.storage
      .from(BUCKET)
      .createSignedUrl(path, 30);
    if (readSignErr || !signedRead?.signedUrl) {
      await adminStorage.storage.from(BUCKET).remove([path]).catch(() => undefined);
      return json({ success: false, error: "FILE_VERIFICATION_FAILED" }, 502);
    }
    const headRes = await fetch(signedRead.signedUrl, {
      headers: { Range: "bytes=0-15" },
    });
    if (!headRes.ok && headRes.status !== 206) {
      await adminStorage.storage.from(BUCKET).remove([path]).catch(() => undefined);
      return json({ success: false, error: "FILE_VERIFICATION_FAILED" }, 502);
    }
    const bytes = new Uint8Array(await headRes.arrayBuffer());
    if (!hasValidMagicBytes(bytes, ext)) {
      await adminStorage.storage.from(BUCKET).remove([path]).catch(() => undefined);
      return json({ success: false, error: "INVALID_FILE_SIGNATURE" }, 400);
    }

    const previousPath = typeof custRow.verify_doc_url === "string" ? custRow.verify_doc_url : null;
    const { error: updateErr } = await adminCore
      .from("dating_customers")
      .update({
        verify_doc_url: path,
        verify_status: "pending",
        verify_note: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", appRow.customer_id)
      .eq("organization_id", appRow.organization_id);

    if (updateErr) {
      console.error("Failed to attach verify_doc_url:", updateErr);
      return json({ success: false, error: "ATTACH_FAILED" }, 500);
    }

    if (previousPath && previousPath !== path && previousPath.startsWith(`${folder}/`)) {
      await adminStorage.storage.from(BUCKET).remove([previousPath]).catch(() => undefined);
    }

    return json({ success: true, verify_status: "pending" });
  } catch (err) {
    console.error("dating-verify-doc-upload-url error:", err);
    return json({ success: false, error: "INTERNAL_ERROR" }, 500);
  }
});
