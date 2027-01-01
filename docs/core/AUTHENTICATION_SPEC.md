# 인증 및 계정 스펙 (`AUTHENTICATION_SPEC`)

- **관할 모듈**: `src/core/auth/` (38소스/13테스트), `src/core/account/` (5소스/0테스트), `src/core/accounts/` (3소스/1테스트)
- **상위 규칙**: [`docs/rules/2_DATA_AND_SECURITY.md`](../rules/2_DATA_AND_SECURITY.md), [`docs/rules/3_COMMERCIAL_UX.md`](../rules/3_COMMERCIAL_UX.md)

---

## 1. 책임 및 인증 흐름

1. **세션 및 컨텍스트 (`AuthProvider.tsx`, `authService.ts`)**:
   - Supabase Auth 세션을 관리하고 로그인 직후 `core/accounts/loginBootstrapService.ts`(`runLoginAccountSync`)를 통해 `staff` · `auth_provider` 계정 상태를 동기화합니다.
   - 다중 사업장/역할(예: A지점 원장 vs B지점 강사) 전환 시 세션 및 쿼리 캐시가 오염되지 않도록 격리합니다.
2. **OAuth 및 외부 인증 제공자**:
   - Kakao, Naver, Toss OAuth 연동을 지원하며, `sync_auth_providers_on_login`, `register_auth_provider` RPC를 통해 `core.auth_providers`와 계정을 안전하게 연결합니다.
3. **직원 초대 및 신원 검증 (`domain/identityVerifier.ts`)**:
   - 직원 초대 토큰(`onboarding_tokens`, `claim_staff_invite`) 및 토큰 폐기(`revoke_member_token`)를 처리합니다. (소비자 포털 QR 클레임 `claimEngine.ts` / `consume_customer_qr`는 `893a6c8`에서 제거됨)
4. **관리자 가장 (Impersonation, `impersonationCoordinator.ts`)**:
   - 슈퍼 어드민이 고객 지원을 위해 테넌트에 진입할 때 `admin_get_tenant_for_impersonation` RPC를 사용하며, 감사 로그와 함께 제한된 컨텍스트로 동작합니다.
5. **로그아웃 및 계정 탈퇴**:
   - `services/signOutCoordinator.ts`가 오프라인 캐시·세션을 정리합니다.
   - `core/account/accountService.ts`는 `delete_my_account` RPC로 개인 계정 탈퇴를 수행합니다.

---

## 2. 주요 DB 테이블 및 RPC

- **테이블**: `core.profiles`, `core.auth_providers`, `core.onboarding_tokens`, `core.security_profile_email_snapshot` (service_role 전용 차단)
- **핵심 RPC**: `admin_get_tenant_for_impersonation`, `claim_staff_invite`, `sync_auth_providers_on_login`, `register_auth_provider`, `revoke_member_token`, `delete_my_account`
