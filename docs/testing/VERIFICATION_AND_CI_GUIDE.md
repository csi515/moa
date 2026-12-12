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
| `npm run test:preset-runtime-parity` | 54개 프리셋, 20개 별칭, `assemblePreset()`, 티어 분류 런타임 검증 | 프리셋·번들 변경 시 |
| `npm run check:all` | `lint` + `check:ci-structure` + `test:architecture` + `check:db-types` + `test:business-invariants:catalog` + `test` | PR·릴리스 전 원스톱 게이트 |

---

## 2. 알려진 검증 스크립트 사각지대 (주의사항)

1. **`npm run check:preset-parity` (`scripts/check-preset-capability-parity.mjs`)**:
   - 실제 검사 범위: `listIndustryPresets()`의 `p.id` 문자열이 `docs/PRESET_CAPABILITY_MATRIX.md`에 `` `${p.id}` `` 형태로 포함되는지만 검사합니다.
   - **미검사 범위**: `p.capabilities` / `p.requiredCapabilities` / `p.name`의 문서 일치 여부, 문서에만 남은 구 프리셋, 실제 DB/UI 구현 여부를 검증하지 않습니다. (런타임 정합성은 `npm run test:preset-runtime-parity`로 보완합니다.)
2. **`npm run check:db-types` (`scripts/check-database-types.mjs`)**:
   - 테이블 누락은 실패 처리하나, `src/lib/supabase/database.types.ts`에 함수가 누락되어도(현행 187개 누락) 경고만 출력하고 exit 0으로 통과합니다.
3. **CI 워크플로우 (`.github/workflows/ci-cd.yml`)**:
   - `quality` 잡은 `check:ci-structure`, `lint`, `test:business-invariants`만 실행하며, `test:architecture`·`check:db-types`·`check:migration-syntax`는 별도 로컬/게이트 실행이 필요합니다.
   - `security-db` 잡(`test:rls-audit` 등)은 `vars.ENABLE_SECURITY_AUDIT == 'true'` 조건부 실행입니다.

---

## 3. E2E 테스트 위치
- `tests/e2e/*.spec.ts` (11개): `piano-wave1-ops-smoke`, `director-signup-journey`, `visual-regression` 등
- `e2e/shuttle-ops-flow.spec.ts` (1개): 셔틀 운영 E2E
- 피아노 외 다수 `basic_ui` 업종에 대한 전용 E2E는 아직 미구축 상태입니다.
