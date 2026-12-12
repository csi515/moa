# 인가 및 RBAC / Field ACL 스펙 (`AUTHORIZATION_RBAC_SPEC`)

- **관할 모듈**: `src/core/authorization/` (15소스/7테스트)
- **상위 규칙**: [`docs/rules/2_DATA_AND_SECURITY.md`](../rules/2_DATA_AND_SECURITY.md), [`docs/rules/7_AGNOSTIC_CONFIGURATION.md`](../rules/7_AGNOSTIC_CONFIGURATION.md)

---

## 1. 단일 진실 공급원 (RBAC → RLS)

- **역할 스키마**: `core.organization_roles`가 사업장 역할의 단일 진실 공급원(SSOT)입니다 (`tenant_roles` 레거시 명칭 사용 금지).
- **권한 키 별칭 (`permissionAliases.ts`, `core.permission_key_aliases`)**:
  - 구 권한 키와 통합 권한 키 간의 하위 호환 매핑을 제공합니다.
- **역할 매트릭스 및 동적 Grant (`roleMatrix.ts`, `permissions.ts`, `authorizationGrantService.ts`)**:
  - 역할 기반 기본 권한(`organization_roles`)과 개별 멤버의 동적 권한 부여(`core.authorization_grants`) 및 지점 스코프(`scopes.ts`)를 결합해 판정합니다.
  - `staffGrants` 레거시 경로는 Phase 4 통합 이후 점진적 폐기 대상입니다.

---

## 2. 민감 필드 마스킹 (Field ACL)

- `fieldAclService.ts`는 `core.sensitive_field_policies` 정책에 따라 역할별로 민감 필드(전화번호, 급여, 메모 등)를 마스킹하거나 `get_customer_masked` RPC를 통해 서버 측 마스킹 데이터를 조회합니다.

---

## 3. Refine 연동 (`accessControlProvider`)

- `src/providers/`의 Refine `accessControlProvider`는 `core/authorization`의 판정 결과를 UI 가시성(`can`)에 연결하되, **최종 데이터 접근 차단은 반드시 Supabase RLS가 강제**합니다 (`docs/operations/REFINE_RUNTIME.md` 참조).
