# Core 플랫폼 아키텍처 개요 (`CORE_OVERVIEW`)

`src/core/`는 Moa-v2의 3계층(`Core – Capability – Preset`) 중 최하위 기반 계층으로, 업종이나 개별 업무 도메인에 무관한 **인증, 테넌트 격리, 권한, 설정·정책, 트랜잭션 일관성, 오프라인/캐시 인프라**를 제공합니다.

---

## 1. Core 3대 불변 원칙

1. **Core 무지의 원칙**: Core는 특정 업종(`piano`, `retail` 등)이나 Capability의 구체적인 업무 의미를 몰라야 합니다.
2. **일반화 인터페이스(Slot) 허용**: Capability를 동적으로 등록·해결·실행하기 위한 메타데이터, 정책, 의존성 해결기(`capabilities`, `presets`, `industry`, `fields`, `policies`)는 Core에 위치합니다.
3. **Shim 동결 원칙**: `src/core/` 내부에 `@/capabilities/*`를 re-export하는 신규 파일을 절대 추가하지 않습니다 (`docs/rules/1_ARCHITECTURE_BOUNDARIES.md` §3.4).

---

## 2. `src/core/` 64개 디렉터리 기능적 분류

| 영역 | 디렉터리 수 | 대표 모듈 | 상세 스펙 |
| :--- | :---: | :--- | :--- |
| **1. 인증·계정** | 3 | `auth`, `account`, `accounts` | [`AUTHENTICATION_SPEC.md`](AUTHENTICATION_SPEC.md) |
| **2. 테넌트·지점·플랜** | 4 | `organizations`, `locations`, `platformSubscription`, `public` | [`ORGANIZATION_TENANT_SPEC.md`](ORGANIZATION_TENANT_SPEC.md) |
| **3. 인가·보안·필드 ACL** | 1 | `authorization` (+ DB RLS) | [`AUTHORIZATION_RBAC_SPEC.md`](AUTHORIZATION_RBAC_SPEC.md), [`DATA_SECURITY_RLS_SPEC.md`](DATA_SECURITY_RLS_SPEC.md) |
| **4. 설정·정책·용어 엔진** | 14 | `presets`, `industry`, `capabilities`, `fields`, `metadata`, `flags`, `policies`, `terminology`, `i18n`, `labels`, `domain`, `fsm`, `activities`, `search` | [`PRESET_CONFIGURATION_SPEC.md`](PRESET_CONFIGURATION_SPEC.md) |
| **5. 일관성·감사·트랜잭션** | 4 | `application`, `idempotency`, `audit`, `resource_locks` | [`DATA_CONSISTENCY_SPEC.md`](DATA_CONSISTENCY_SPEC.md) |
| **6. 이벤트·아웃박스·알림** | 5 | `outbox`, `events`, `webhooks`, `push`, `notifications` | [`EVENT_OUTBOX_SPEC.md`](EVENT_OUTBOX_SPEC.md) |
| **7. 캐시·오프라인·플랫폼** | 5 | `query`, `storage`, `platform`, `database`, `logging` | [`CACHE_OFFLINE_SPEC.md`](CACHE_OFFLINE_SPEC.md) |
| **8. UI·유틸·공통 보조** | 15 | `address`, `brand`, `legal`, `feedback`, `utils`, `types`, `demo`, `diagnostics`, `dashboard`, `help`, `notices`, `onboarding`(deprecated), `operations`, `sessions`, `invariants`(테스트 전용) | [`CORE_MODULE_CATALOG.md`](CORE_MODULE_CATALOG.md) |
| **9. 동결 Compatibility Shim** | 0 (제거 완료) | ~~`availability`, `calendar`, `capacity`, `commerce`, `finance`, `inventory`, `loyalty`, `product`, `sales`, `waitlist`~~ | [`CORE_MODULE_CATALOG.md`](CORE_MODULE_CATALOG.md) §2 |
| **10. Capability 분리 예정(레거시 혼재)** | 13 | `schedules`, `parent`, `resources`, `transport`, `students`, `lessons`, `attendance`(오프라인 큐 1), `booking`, `services`, `ledger`, `customer`, `customers`, `staff` | 아래 §3 참조 |

---

## 3. Core ↔ Capability 경계 이관 로드맵 (현행 코드 정직 표기)

2026-12 전수 감사 및 오너 결정([`docs/PRODUCT_SCOPE.md`](../PRODUCT_SCOPE.md) 결정 2)에 따라, 현재 `src/core/`에 남아 있는 아래 도메인 로직은 **향후 `src/capabilities/`로 분리·이관할 대상**입니다.

| 대상 Core 디렉터리 | 현행 코드상의 실제 소유권 | 아키텍처 문제점 | 개발 규칙 (필수 준수) |
| :--- | :--- | :--- | :--- |
| `core/schedules/` (+ `services/`) | `schedules`, `reservations` 테이블 및 9개 RPC, 예약 상태머신·보강·패스 차감 소유 | Core가 핵심 예약/수업 도메인을 직접 소유하고 `@/capabilities/{attendance,scheduling,billing}` 역참조 | **신규 예약/수업 로직 추가 금지** (`capabilities/booking`·`scheduling`에 작성) |
| `core/parent/` | `parent_student_links` 원자 교체(`replace_org_parent_student_links`) 및 브리지 RPC, 보호자 연락처·가족 연결 메타데이터 (원장/직원 관리용) | 실제 데이터·RPC가 Core에 집중되고 `capabilities/parent`는 어댑터만 존재 | 신규 보호자 기능은 Capability 분리 원칙 준수 |
| `core/resources/` | `room_reservations` 및 8개 RPC 호출 | `capabilities/resources/`와 12개 파일 중복 + 역참조 | 신규 코드는 `capabilities/resources` 사용 |
| `core/transport/` | `types.ts` (`PickupAddress` 타입)만 잔존 (중복 UI·shim 제거 완료) | `services/adapters/sync/mappers`에서 타입만 참조 | 신규 코드는 `capabilities/vehicle_shuttle` 사용 |
| `core/students/`, `core/lessons/` | 학원 `billingMode`('monthly'\|'session_pass'), 학년/레벨, 레슨 CRUD | 교육/학원 업종 특화 개념이 Core에 위치 | 신규 학원 기능은 `capabilities/roster`, `curriculum_progress` 사용 |
| `core/customer/`, `core/staff/` | 연습실 예약(`CustomerPracticeRoomView`), `TeacherManagementView`, `teacherPayroll` import | 업종 특화 UI 및 급여 Capability 역참조 | 신규 고객/직원 기능은 `capabilities/roster` 등 사용 |

### Core 내부 구조적 정리 대상 (참고)
- **용어 3중 분리**: `terminology`, `i18n`, `labels` (`terms` 중복 제거 완료, UI 표준 훅은 `useTerminology()` / `useTenantTerms()` 권장)
- **상태 머신 2중 구현**: `core/domain/stateMachine.ts` vs `core/fsm/finiteStateMachine.ts`
- **단수/복수 공존**: `account`/`accounts`, `customer`/`customers` (`TenantContext`는 `core/auth/context/TenantContext`로 단일화 완료)
- **Core 내 업종 하드코딩 잔존**: `core/industry/defaultExpenseCategories.ts`(`DEFAULT_PIANO_EXPENSE_CATEGORIES`), `core/types/schedule.ts`(`reformer`, `careIntervalDays`)
