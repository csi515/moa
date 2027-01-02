/**
 * Edge Function 공통 CORS Origin 화이트리스트 헤더 리졸버.
 * `ALLOWED_ORIGINS` 환경변수(쉼표 구분)가 설정되어 있으면 엄격히 일치하는 Origin만 허용하며,
 * 미설정 시 로컬 개발 및 배포 프리뷰 도메인(`.vercel.app`, `.cloud.run`)만 허용한다.
 */
export function resolveCorsHeaders(
  req: Request,
  options?: {
    methods?: string;
    headers?: string;
    fallbackOrigin?: string;
  }
): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const rawAllowList = Deno.env.get("ALLOWED_ORIGINS") ?? "";
  const allowList = rawAllowList
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  let allowOrigin = "";
  if (allowList.length > 0) {
    if (allowList.includes(origin)) allowOrigin = origin;
  } else if (
    origin.startsWith("http://localhost:") ||
    origin.startsWith("http://127.0.0.1:") ||
    origin.endsWith(".vercel.app") ||
    origin.endsWith(".cloud.run")
  ) {
    allowOrigin = origin;
  }

  return {
    "Access-Control-Allow-Origin": allowOrigin || (options?.fallbackOrigin ?? "https://moa.app"),
    "Vary": "Origin",
    "Access-Control-Allow-Headers":
      options?.headers ?? "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": options?.methods ?? "POST, OPTIONS",
  };
}
