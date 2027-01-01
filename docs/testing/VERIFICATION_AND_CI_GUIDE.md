# 검증 및 CI 품질 게이트 가이드 (`VERIFICATION_AND_CI_GUIDE`)

Moa-v2의 정적 검사, 아키텍처 경계 검사, DB 타입/마이그레이션 검사, 불변식 테스트 및 E2E 테스트 체계입니다.

---

## 1. 주요 npm 스크립트 (`package.json` 기준)

| 명령어 | 검증 대상 | 사용 시점 |
| :--- | :--- | :--- |
| `npm run test:fast` | `check:quick` + `test:changed` | 일상 개발 중 빠른 피드백 |
| `npm run check:ui` | 공통 UI 프리미티브 SSOT 및 `LEGACY_*_BASELINE` | UI 수정 시 |
| `npm run lint` | `tsc --noEmit` 타입 체크 | 수시 |
| `npm run test:architecture` | 의존성 경계, UI/데이터 경계, 시간 결정론, 용어 누수, 타입 안전성, UI 일관성, 데스크톱 반응형, `check-preset-capability-parity.mjs`, `check-architecture.ts` | 아키텍처·프리셋 변경 시 |
| `npm run test:preset-runtime-parity` | 49개 등록 프리셋, 17개 별칭, `assemblePreset()`, 티어 분류 런타임 검증 | 프리셋·번들 변경 시 |
| `npm run check:all` | `lint` + `check:ci-structure` + `test:architecture` + `check:db-types` + `test:business-invariants:catalog` + `test` (Phase 0~5 불변식 포함) | PR·릴리스 전 원스톱 게이트 |

---

## 2. 검증 체계 및 CI 게이트 동작 기준

1. **`npm run check:preset-parity` (`scripts/check-preset-capability-parity.mjs`)**:
   - `listIndustryPresets()`의 `p.id` 문자열이 `docs/PRESET_CAPABILITY_MATRIX.md`와 일치하는지 검사합니다. (런타임 구성 및 뷰 연결은 `npm run test:preset-runtime-parity`, `npm run test:phase3-parity`가 함께 검증합니다.)
2. **`npm run check:db-types` (`scripts/check-database-types.mjs`)**:
   - 마이그레이션 테이블(`217개`) 누락 시 실패 처리하며, 함수 타입 누락은 허용 래치(24개 상한, 트리거/내부 루틴 중심) 초과 시 실패합니다. (`as never` 상한은 `check-type-safety.mjs` 기준 `17건`, `SSOT_LEGACY_READ_BASELINE`은 `55개 파일 / 142건`, `architecture-import-baseline.json`은 `108건`입니다.)
3. **CI 워크플로우 (`.github/workflows/ci-cd.yml`)**:
   - `quality` 잡은 `check:ci-structure`, `lint`, `test:business-invariants`(내부 카탈로그에 `test:architecture`, `check:db-types`, `test:phase0-1-security`, `test:phase2-resilience`, `test:phase3-parity`, `test:phase4-docs`, `test:phase5-debt` 포함)를 실행합니다.
   - `security-db` 잡은 `vars.ENABLE_SECURITY_AUDIT == 'true'` 조건에서 `AUDIT_REQUIRE_LIVE=1`을 전달해 시드/JWT 누락 시 dry-run 통과가 아닌 즉시 실패(`exit 1`)로 동작합니다. (`check:migration-syntax` / `check:migrations`는 마이그레이션 변경 시 별도 게이트로 함께 실행합니다.)
4. **Supabase Auth 수동 보안 설정 및 운영 트래픽 인덱스 감사 (SQL 범위 외 / 운영 후)**:
   - `auth_leaked_password_protection` (HaveIBeenPwned 유출 비밀번호 차단)은 SQL 마이그레이션이 아닌 Supabase Dashboard(`Authentication → Sign In / Security`)에서 활성화 상태를 운영 환경에 맞게 유지합니다.
   - 운영 트래픽 14~30일 누적 후 [`scripts/db-traffic-advisor-audit.sql`](../../scripts/db-traffic-advisor-audit.sql)(읽기 전용 진단 SQL)로 `idx_fk_*` 활용 및 미사용 레거시 인덱스를 점검합니다.

---

## 3. E2E 테스트 위치
- `tests/e2e/*.spec.ts` (13개): `piano-wave1-ops-smoke`, `piano-director-lifecycle`, `piano-billing-ledger`, `director-signup-journey`, `visual-regression` 등
- `e2e/shuttle-ops-flow.spec.ts` (1개): 셔틀 운영 E2E
- 피아노 외 다수 `basic_ui` 업종에 대한 전용 E2E는 아직 미구축 상태입니다.
