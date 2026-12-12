# 데이터 일관성·커맨드·감사 스펙 (`DATA_CONSISTENCY_SPEC`)

- **관할 모듈**: `src/core/application/` (5소스/2테스트), `src/core/idempotency/` (5소스/1테스트), `src/core/audit/` (11소스/2테스트), `src/core/resource_locks/` (1소스/1테스트)
- **상위 규칙**: [`docs/rules/2_DATA_AND_SECURITY.md`](../rules/2_DATA_AND_SECURITY.md)

---

## 1. 커맨드 실행기 및 멱등성 (`application`, `idempotency`)

- `core/application/commandExecutor.ts`는 `requestContext.ts`를 기반으로 **멱등성 검증 + 감사 로그 기록 + Outbox 이벤트 발행**을 단일 실행 파이프라인으로 묶습니다.
- `core/idempotency/` (`evaluate.ts`, `hash.ts`)는 네트워크 재시도나 이중 클릭 시 동일 커맨드가 중복 실행되지 않도록 요청 해시 및 멱등 키를 평가합니다.

---

## 2. 원자적 RPC 및 동시성 잠금 규율

- 금전(수납/환불/포인트), 재고, 회차권(Pass) 차감 등 복합 상태 변경은 클라이언트 다중 쿼리 대신 **Supabase 원자적 RPC** (`BEGIN ... COMMIT`, `SELECT ... FOR UPDATE` 행 잠금, `ON CONFLICT` 멱등 처리)를 호출해야 합니다.
- `core/resource_locks/resourceLockErrors.ts`는 분산/낙관적 락 충돌 시 사용자 안내용 에러로 매핑합니다.
- RPC 실행 후에는 반드시 `crossCacheBridge`를 호출해 Refine 쿼리 캐시를 동기화합니다.

---

## 3. 감사 추적 (`audit`)

- `auditService.ts`, `auditWriter.ts`, `auditRepository.ts`가 `core.audit_logs` 테이블에 `append_audit_log` RPC로 불변 감사 로그를 기록합니다.
- `auditExportInterceptor.ts` 및 `sanitize.ts`는 CSV/데이터 내보내기 시 감사 이력을 남기고 민감정보를 마스킹합니다.
