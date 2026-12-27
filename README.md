# Moa

**Moa(모아)**는 소규모 매장, 학원, 스튜디오, 웰니스, 케어 사업장을 위한 **Core – Capability – Preset** 기반 다업종 사업장 관리 플랫폼입니다.

> **제품 범위 안내**: 기업용 업무관리(MBO, 전사 다단계 결재, 3-Way 구매매칭, 제조 4M 변경관리, R&D ELN 등)는 **EP_Apps** 제품 영역으로 분리되어 있으며, 상세 기준은 [`docs/PRODUCT_SCOPE.md`](docs/PRODUCT_SCOPE.md)를 참조합니다.

---

## 1. 아키텍처 개요 (Core – Capability – Preset)

```text
1. Core        (src/core/)          인증, 테넌트 격리, RBAC, 공통 설정·정책·캐시·감사 기반
      ↓
2. Capability  (src/capabilities/)  업종 중립적 독립 업무 영역 (출결, 예약, 수납, 재고 등)
      ↓
3. Preset      (src/app/presets/)   Capability 조합 + 업종별 설정 (49개 등록 프리셋)
```

- **개발 헌법 및 규칙**: [`AGENTS.md`](AGENTS.md) · [`docs/DOCUMENTATION_INDEX.md`](docs/DOCUMENTATION_INDEX.md) · [`docs/rules/`](docs/rules/1_ARCHITECTURE_BOUNDARIES.md)
- **AI 코딩 규칙**: [`.cursorrules`](.cursorrules)

---

## 2. 로컬 개발 환경 및 실행

- **필수 요구사항**: Node.js `>= 22` (`.nvmrc` 참조)

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (Vite)
npm run dev

# 타입 체크 및 프로덕션 빌드
npm run build
```

---

## 3. 검증 및 테스트 명령어

일상 개발 시에는 변경 범위에 맞는 가벼운 검사를 사용하고, PR·배포 전에는 전체 게이트를 실행합니다.

```bash
# 빠른 증분 검사 및 변경 관련 테스트
npm run test:fast

# UI 일관성 및 공통 프리미티브 검사
npm run check:ui

# 타입 체크
npm run lint

# 아키텍처·경계·UI·프리셋 정합성 일괄 검사
npm run test:architecture

# 최종 배포 전 원스톱 통합 검증 (타입 + CI구조 + 아키텍처 + DB타입 + Phase 0~4 불변식/계약 테스트)
npm run check:all

# Phase별 보안·상태·업종 정합성 검증
npm run test:phase0-1-security
npm run test:phase2-resilience
npm run test:phase3-parity
npm run test:phase4-docs

# DB 마이그레이션 구문 및 린트 검사
npm run check:migration-syntax
npm run check:migrations
```

상세 CI 및 테스트 구조는 [`docs/testing/VERIFICATION_AND_CI_GUIDE.md`](docs/testing/VERIFICATION_AND_CI_GUIDE.md)를 참조하세요.

---

## 4. 주요 문서 바로가기

- **전체 문서 목차**: [`docs/DOCUMENTATION_INDEX.md`](docs/DOCUMENTATION_INDEX.md)
- **제품 범위(Moa vs EP_Apps)**: [`docs/PRODUCT_SCOPE.md`](docs/PRODUCT_SCOPE.md)
- **Core 스펙**: [`docs/core/CORE_OVERVIEW.md`](docs/core/CORE_OVERVIEW.md) · [`docs/core/CORE_MODULE_CATALOG.md`](docs/core/CORE_MODULE_CATALOG.md)
- **Capability 카탈로그**: [`docs/capabilities/CAPABILITY_CATALOG.md`](docs/capabilities/CAPABILITY_CATALOG.md)
- **업종·Preset 카탈로그**: [`docs/industries/INDUSTRY_CATALOG.md`](docs/industries/INDUSTRY_CATALOG.md) · [`docs/PRESET_CAPABILITY_MATRIX.md`](docs/PRESET_CAPABILITY_MATRIX.md)
- **DB 마이그레이션·롤백 가이드**: [`docs/operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md`](docs/operations/DB_MIGRATION_AND_ROLLBACK_GUIDE.md)
