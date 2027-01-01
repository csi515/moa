# Moa-v2 문서 체계 색인 (Documentation Index)

이 문서는 Moa-v2 저장소 전체 문서의 단일 목차(SSOT)입니다.
AI 개발 도구와 개발자는 새로운 업종이나 기능을 추가할 때 **반드시 아래 순서대로** 현행 문서를 확인해야 하며, `docs/archive/` 문서는 과거 이력 참고용으로만 취급합니다.

---

## 1. 제품 범위 및 거버넌스 (Governance & Scope)

| 문서 | 역할 | 비고 |
| :--- | :--- | :--- |
| [`README.md`](../README.md) | 프로젝트 개요, 로컬 실행, 검증 명령어 | 루트 진입점 |
| [`AGENTS.md`](../AGENTS.md) | 최상위 AI 개발 헌법 (3계층 원칙, 6단계 검증) | 최상위 규범 |
| [`.cursorrules`](../.cursorrules) | AI 에이전트 자동 주입용 요약 규범 | `AGENTS.md`·`docs/rules/` 종속 |
| [`docs/PRODUCT_SCOPE.md`](PRODUCT_SCOPE.md) | **Moa vs EP_Apps 제품 범위 및 오너 결정 기준** | 기업형 이관·유령 테이블·Core 분리 기준 |
| [`DESIGN.md`](../DESIGN.md) | 디자인 방향 및 시각 스타일 가이드 | UI/토큰 설계 참고 |

---

## 2. 아키텍처 및 개발 규칙 (`docs/rules/`)

| 문서 | 관할 영역 |
| :--- | :--- |
| [`docs/rules/1_ARCHITECTURE_BOUNDARIES.md`](rules/1_ARCHITECTURE_BOUNDARIES.md) | 3계층 경계, 의존성 방향, 포털 격리, Core Shim 동결, 용어 다형성 |
| [`docs/rules/2_DATA_AND_SECURITY.md`](rules/2_DATA_AND_SECURITY.md) | 멀티테넌트 RLS, 원자적 RPC, Refine 페칭, 캐시 동기화, 타임존 결정론 |
| [`docs/rules/3_COMMERCIAL_UX.md`](rules/3_COMMERCIAL_UX.md) | 4-State UI, Honest UX, 공통 UI 프리미티브 SSOT, 모바일·태블릿·데스크톱 규격 |
| [`docs/rules/4_DESIGN_AND_MOTION.md`](rules/4_DESIGN_AND_MOTION.md) | 4-Tier 모션 위계, 고정폭 숫자(`tabular-nums`), 시맨틱 컬러 토큰 |
| [`docs/rules/UI_AUDIT_CHECKLIST.md`](rules/UI_AUDIT_CHECKLIST.md) | 접근성·폼·오버플로우·모션 실무 UI 품질 감사 체크리스트 |
| [`docs/rules/5_EXTERNAL_INTEGRATION.md`](rules/5_EXTERNAL_INTEGRATION.md) | 포트-어댑터 패턴, PG·알림톡 등 외부 SDK 격리 |
| [`docs/rules/6_PRESET_LIFECYCLE.md`](rules/6_PRESET_LIFECYCLE.md) | 비파괴 프리셋 전환, 온보딩 마법사 멱등성 |
| [`docs/rules/7_AGNOSTIC_CONFIGURATION.md`](rules/7_AGNOSTIC_CONFIGURATION.md) | 업종 분기 금지, DB 기반 필드·정책 설정 엔진 |
| [`docs/rules/8_PERFORMANCE_OPTIMIZATION.md`](rules/8_PERFORMANCE_OPTIMIZATION.md) | 디바운스·스로틀·메모이제이션·지연 로딩·가상 스크롤·이미지 최적화 |

---

## 3. Core 플랫폼 스펙 (`docs/core/`)

| 문서 | 관할 영역 |
| :--- | :--- |
| [`docs/core/CORE_OVERVIEW.md`](core/CORE_OVERVIEW.md) | Core 3원칙, 64개 모듈 분류, 향후 Capability 분리 대상(6영역) 경계 |
| [`docs/core/CORE_MODULE_CATALOG.md`](core/CORE_MODULE_CATALOG.md) | 64개 디렉터리 전체 카탈로그, 동명 모듈 소유권 매트릭스 |
| [`docs/core/AUTHENTICATION_SPEC.md`](core/AUTHENTICATION_SPEC.md) | `auth`, `account`, `accounts`, OAuth, Impersonation, PIN 인증 |
| [`docs/core/ORGANIZATION_TENANT_SPEC.md`](core/ORGANIZATION_TENANT_SPEC.md) | `organizations`, `locations`, 부서 격리, 가입 요청, 역할 시딩 |
| [`docs/core/AUTHORIZATION_RBAC_SPEC.md`](core/AUTHORIZATION_RBAC_SPEC.md) | `authorization`, 역할 매트릭스, 동적 Grant, Field ACL |
| [`docs/core/DATA_SECURITY_RLS_SPEC.md`](core/DATA_SECURITY_RLS_SPEC.md) | `organization_id` 격리, RLS 패턴, Soft Delete, 217개 테이블 보안 기준 |
| [`docs/core/PRESET_CONFIGURATION_SPEC.md`](core/PRESET_CONFIGURATION_SPEC.md) | `presets`, `industry`, `fields`, `policies`, `flags`, 용어 엔진 |
| [`docs/core/DATA_CONSISTENCY_SPEC.md`](core/DATA_CONSISTENCY_SPEC.md) | `application` 커맨드 실행기, `idempotency`, `audit`, 원자적 RPC |
| [`docs/core/EVENT_OUTBOX_SPEC.md`](core/EVENT_OUTBOX_SPEC.md) | `outbox`, `events`, `webhooks`, Transactional Outbox 계약 |
| [`docs/core/CACHE_OFFLINE_SPEC.md`](core/CACHE_OFFLINE_SPEC.md) | Refine v5 + TanStack Query + Dexie(`moaDexieDb`) + `crossCacheBridge` |

---

## 4. Capability 스펙 (`docs/capabilities/`)

| 문서 | 관할 영역 |
| :--- | :--- |
| [`docs/capabilities/CAPABILITY_CATALOG.md`](capabilities/CAPABILITY_CATALOG.md) | 97개 등록 Capability 성숙도 등급표, Alias/중복, 제외 목록 |
| [`docs/CAPABILITY_CODE_MAP.md`](CAPABILITY_CODE_MAP.md) | 97개 Capability 코드 경로 자동 생성 지도 (`npm run docs:code-map`) |
| [`docs/capabilities/_TEMPLATE_CAPABILITY_SPEC.md`](capabilities/_TEMPLATE_CAPABILITY_SPEC.md) | 신규/기존 Capability 기능정의서 표준 템플릿 |
| `docs/capabilities/specs/*.md` | `VERIFIED`/`PERSISTED` 핵심 Capability 상세 스펙 (`billing`, `booking`, `attendance`, `passes`, `commerce`, `roster`, `scheduling` 등) |

---

## 5. 업종 및 Preset 스펙 (`docs/industries/`)

| 문서 | 관할 영역 |
| :--- | :--- |
| [`docs/PRESET_CAPABILITY_MATRIX.md`](PRESET_CAPABILITY_MATRIX.md) | 등록 프리셋(49개) × 번들 매핑 자동 생성 SSOT (`check:preset-parity` 대상) |
| [`docs/industries/INDUSTRY_CATALOG.md`](industries/INDUSTRY_CATALOG.md) | 49개 프리셋 노출 경로, 전용 8 + 공유 3 + Generic 37 + 숨김 1 분류 |
| [`docs/industries/_TEMPLATE_INDUSTRY_SPEC.md`](industries/_TEMPLATE_INDUSTRY_SPEC.md) | 업종 기능정의서 표준 템플릿 (Capability 상세 중복 금지) |
| `docs/industries/groups/*.md` | 산업군 공통 규칙 (`INDUSTRY_GROUPS_OVERVIEW.md`) |
| `docs/industries/specs/*.md` | 전용 모듈 및 핵심 업종별 차이점 스펙 (`piano`, `retail`, `rotation_dating`, `pilates`, `daycare`, `skin_clinic`, `sauna_jjimjilbang`, `gym_fitness`, `culture_center`, [`specialized_industries.md`](industries/specs/specialized_industries.md)) |

---

## 6. 테스트·품질 및 운영 (`docs/testing/`, `docs/operations/`)

| 문서 | 관할 영역 |
| :--- | :--- |
| [`docs/testing/VERIFICATION_AND_CI_GUIDE.md`](testing/VERIFICATION_AND_CI_GUIDE.md) | `check:all`, `check:preset-parity` 실제 검증 범위, CI 잡, E2E 경로 |
| [`docs/testing/PIANO_SOFT_LAUNCH_CHECKLIST.md`](testing/PIANO_SOFT_LAUNCH_CHECKLIST.md) | 피아노 학원 Soft Launch Go/No-Go 체크리스트 |
| [`docs/testing/RETAIL_CUSTOMER_PRESET_EXTENSION_CHECKLIST.md`](testing/RETAIL_CUSTOMER_PRESET_EXTENSION_CHECKLIST.md) | 소매 고객 허브 타 프리셋 확장 체크리스트 |
| [`docs/operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md`](operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md) | `supabase/migrations/` 규칙, Expand & Contract, 롤백·아카이브 절차 |
| [`docs/operations/REFINE_RUNTIME.md`](operations/REFINE_RUNTIME.md) | Refine v5 Application Layer와 Supabase Authoritative Layer 역할 분담 |

---

## 7. 아카이브 정책 (`docs/archive/`)

- 완료된 개발 계획, 일회성 감사/조치 로그, 코드에서 제거된 기능(`personal_plant_ops` 등)의 문서는 [`docs/archive/README.md`](archive/README.md) 정책에 따라 `docs/archive/`로 이관합니다.
- **아카이브 문서는 현행 구현 기준(SSOT)으로 사용하지 않습니다.**
