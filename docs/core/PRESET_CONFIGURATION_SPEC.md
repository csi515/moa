# 범용 설정·프리셋·정책·용어 엔진 스펙 (`PRESET_CONFIGURATION_SPEC`)

- **관할 모듈**: `src/core/presets/`, `src/core/industry/`, `src/core/capabilities/`, `src/core/fields/`, `src/core/metadata/`, `src/core/flags/`, `src/core/policies/`, `src/core/terminology/`, `src/core/i18n/`, `src/core/labels/`, `src/core/terms/`
- **상위 규칙**: [`docs/rules/6_PRESET_LIFECYCLE.md`](../rules/6_PRESET_LIFECYCLE.md), [`docs/rules/7_AGNOSTIC_CONFIGURATION.md`](../rules/7_AGNOSTIC_CONFIGURATION.md)

---

## 1. 프리셋 & 업종 메타엔진 (`presets`, `industry`, `capabilities`)

1. **런타임 SSOT (`src/app/presets/presetRegistry.ts`)**:
   - `INDUSTRY_PRESETS` (TS 53 + JSON 1 `craft_workshop_data` = **54개**), `PRESET_ALIASES` (20개), `CAPABILITY_BUNDLES` (**117개**)가 런타임 프리셋 해석의 SSOT입니다.
2. **Core 측 조립/의존성 (`src/core/presets/`, `src/core/capabilities/`)**:
   - `capabilityDependency.ts`, `opsCapabilityReadiness.ts`, `presetAssembler.ts`, `presetResolver.ts`가 의존성 그래프와 런타임 준비도를 계산합니다.
3. **레거시 카탈로그 공존 주의**:
   - `src/core/industry/definitions.ts` (`DEFINITION_LIST` 72개, `PUBLIC_SELECTABLE_INDUSTRY_IDS` 8개) 및 `src/core/presets/definitions.ts` (`PRESET_DEFINITIONS` 32개 중 27개 런타임 미등록)가 공존하므로 신규 코드에서는 반드시 `presetRegistry.ts`를 기준으로 참조합니다.

---

## 2. DB 기반 동적 필드 & 정책 엔진 (`fields`, `metadata`, `policies`, `flags`)

| 모듈 | DB 테이블 / RPC | 역할 |
| :--- | :--- | :--- |
| `core/fields` | `core.field_definitions` / `seed_field_definitions_from_preset` | 테넌트별 커스텀 필드 정의 및 프리셋 시딩 |
| `core/metadata` | `products.metadata` 등 + `dualRead.ts` | 스키마 확장 필드 듀얼 리드 |
| `core/policies` | `allocation_policies`, `lifecycle_transitions`, `lifecycle_side_effects`, `tax_policies`, `rounding_policies` | 배정·예약 라이프사이클·세금·반올림 정책 (`resolve_*`, `upsert_*` RPC) |
| `core/flags` | `featureFlagEngine.ts`, `FeatureGate.tsx`, `useFeatureFlag.ts` | 기능 플래그 평가 및 점진적 롤아웃 게이트 |

---

## 3. 다업종 용어 다형성 (`terminology`, `i18n`, `labels`, `terms`)

- 현재 Core 내에 4개 디렉터리가 존재하나, **UI 표준 진입점은 `src/core/terminology/useTerminology.ts` (`useTerminology().t(...)`)** 입니다.
- 신규 UI에서 고객·강사·수업 등 업종 용어를 직접 하드코딩하는 것은 금지되며 `scripts/check-terminology-leak.mjs`가 CI에서 차단합니다.
