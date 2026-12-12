# 조직·테넌트·지점 격리 스펙 (`ORGANIZATION_TENANT_SPEC`)

- **관할 모듈**: `src/core/organizations/` (38소스/8테스트), `src/core/locations/` (16소스/3테스트), `src/core/contexts/` (1소스/1테스트), `src/core/platformSubscription/` (5소스/1테스트), `src/core/public/` (9소스/2테스트)

---

## 1. 테넌트 및 다지점 격리 모델

1. **사업장 컨텍스트 (`OrganizationProvider.tsx`, `organizationService.ts`)**:
   - 모든 사업장 데이터는 `organization_id`를 기준으로 격리됩니다.
   - `TenantContext.tsx`(`core/contexts/` 및 `core/auth/context/`)는 사업장 전환(`switchOrganization`) 시 인메모리 React Query 캐시를 즉시 초기화해 타 테넌트 데이터 잔류를 차단합니다.
2. **부서(Department) 스코프 (`departmentScope.ts`)**:
   - `departments` 테이블 및 `move_department` RPC로 조직 내 부서 단위 스코프를 지원합니다.
3. **다지점(Location) 및 본사 통합 (`locationService.ts`, `branchConsolidationEngine.ts`, `BranchConsolidationHqView.tsx`)**:
   - `locations` 테이블 및 `ensure_default_organization_location` RPC로 지점별 데이터 스코프 가드(`locationAware.ts`)와 본사(HQ) 통합 뷰를 제공합니다.
4. **가입 요청 및 소유권 이전 (`joinRequestService.ts`, `epRoleSeed.ts`)**:
   - `submit_join_request`, `approve_join_request`, `reject_join_request`, `transfer_organization_ownership` RPC로 멤버십 라이프사이클을 관리합니다.
5. **플랜 및 공개 랜딩**:
   - `platformSubscriptionService.ts`는 `is_feature_enabled` RPC로 SaaS 플랜별 기능 게이트를 평가합니다.
   - `core/public/services/publicOrgService.ts`는 비로그인 공개 사업장 조회(`search_public_organizations`, `get_public_organization_by_code`, `submit_public_consultation`)를 제공합니다.

---

## 2. 주요 DB 테이블 및 RPC

- **테이블**: `core.organizations`, `core.organization_members`, `core.organization_roles`, `core.departments`, `core.locations`, `core.tenant_operating_hours`, `platform.plans`, `platform.subscriptions`, `platform.feature_entitlements`
- **핵심 RPC (15+종)**: `create_organization`, `delete_organization`, `transfer_organization_ownership`, `get_user_memberships`, `set_active_membership`, `clear_active_membership`, `submit_join_request`, `approve_join_request`, `reject_join_request`, `move_department`, `assign_or_revoke_member_role`, `grant_member_feature_permission`, `ensure_default_organization_location`, `is_feature_enabled`
