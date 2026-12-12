# 업종(Preset) 표준 기능정의서 템플릿 (`_TEMPLATE_INDUSTRY_SPEC`)

> **작성 원칙**: 업종 문서에서는 **공통 Capability의 상세 업무 규칙을 중복 정의하지 않습니다.** 해당 Capability 스펙(`docs/capabilities/specs/*.md`)을 링크로 참조하고, 이 문서에는 **사업 모델·역할·필수 Capability·업종 특화 정책/용어·전용 UI 차이점**만 기술합니다.

---

## 1. 프리셋 메타데이터
- **Preset ID**: `<preset_id>` (`src/app/presets/categories/...`)
- **UI 형태**: `전용 모듈 (src/industries/<id>/)` | `공유 모듈 (<target>)` | `GenericIndustryShell`
- **성숙도 (`readinessLevel`)**: `verified | persisted | isolated | basic_ui | configured`
- **노출 경로**: `QuickSetupPage` (`Y/N`) / `CreateOrganizationWizard` (`Y/N`)

## 2. 사업 모델 및 사용자 역할
- 핵심 수익 모델 및 프리셋에 선언된 역할(Roles)

## 3. 활성 및 필수 Capability 조합
- **필수 (`requiredCapabilities`)**: ...
- **기본 활성 (`capabilities`)**: ...
- **선택 (`opt-in`)**: ...

## 4. 업종별 정책·용어·전용 UI 차이점
- `useTerminology()` 치환 용어 (고객/강사/이용권 등)
- 전용 모듈(`src/industries/<id>/`)에만 존재하는 특화 화면 및 DB 스키마(`piano.*`, `bath.*` 등)

## 5. 미구현 항목 및 검증
- Placeholder 뷰 또는 미구현 워크플로우
- 전용 회귀/E2E 테스트 경로
