# Capability 표준 기능정의서 템플릿 (`_TEMPLATE_CAPABILITY_SPEC`)

> **작성 원칙**: Capability 스펙은 **업종 중립적(Industry-Agnostic) 공통 업무 규칙**만 정의합니다. 특정 업종(`piano`, `retail` 등)의 화면 차이나 용어는 `docs/industries/`에 위임합니다.

---

## 1. 메타데이터 및 성숙도
- **Capability ID**: `<capability_id>` (`src/capabilities/<capability_id>/`)
- **번들 매핑**: `CAPABILITY_BUNDLES` 등록 여부 (`Y/N`)
- **성숙도 등급**: `VERIFIED | PERSISTED | PARTIAL | UI_ONLY | ISOLATED | DEPRECATED`
- **제품 범위**: `Moa 핵심` | `EP_Apps 이관/숨김 대상` | `미완성 비활성/제거 대상`

## 2. 업무 목적 및 핵심 흐름
- 업종과 무관하게 해결하는 본질적 업무와 상태 전이(State Machine)를 기술합니다.

## 3. 데이터 모델 및 보안 (DB · RLS · RPC)
- **소유 테이블**: `core.<table_name>` (테넌트 격리 `organization_id`, Soft Delete `deleted_at` 여부)
- **RLS 정책**: 적용 여부 및 접근 역할
- **원자적 RPC**: 동시성 잠금(`FOR UPDATE`) 및 멱등성 처리가 포함된 RPC 목록

## 4. UI 계약 및 설정 스키마
- **진입 라우트 / 뷰**: `StandardListView`, `FormModal`, `MasterDetailLayout` 등 공통 프리미티브 준수 여부
- **설정 옵션(`setupSchema` / 정책)**: 업종별 차이를 표현하는 옵션 키 (하드코딩 분기 금지)
- **용어 키**: `useTerminology()`로 치환되는 용어 키

## 5. 검증 현황 및 주의사항
- **단위/불변식/E2E 테스트**: 실제 테스트 파일 경로
- **알려진 제한·중복·유령 테이블 경고**: (해당 시 필수 표기)
