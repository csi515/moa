---
name: moa-regression-guard
description: Moa-v2의 피아노 업종·Core·프리셋 변경 후 아키텍처, UI 일관성, 비즈니스 불변성, 번들 회귀를 빠르게 검증하는 프로젝트 전용 체크리스트 스킬.
---

# Moa-v2 Regression Guard

Moa-v2에서 `src/industries/piano`, `src/core`, `src/capabilities`, `src/app/presets`를 수정한 뒤 실행하는 표준 검증 절차입니다.

## 1. 빠른 단위·계약 검증 (일상 개발)
1. 타입 검사: `npm run lint` (`tsc --noEmit`)
2. UI·아키텍처·프리셋 매트릭스 정합성: `npm run test:architecture`
3. 수정 도메인 단위 테스트:
   - 피아노 출결/임시이동: `npm run test:piano-expected-attendance`
   - 시간표 임시이동 도메인: `npx tsx src/capabilities/scheduling/domain/temporaryMoveHelpers.test.ts`
   - 청구/형제할인: `npx tsx src/capabilities/billing/finance/services/invoicePaymentService.test.ts`
   - 예약 쓰기 경로: `npm run test:booking-write-path`

## 2. 배포·PR 전 전체 무회귀 검증
1. `npm run check:all` (아키텍처·UI 일관성·데스크톱 반응형·프리셋 패리티·103개 비즈니스 불변성 테스트 전수 실행)
2. `npm run build` (청크 순환 경고 및 초기 번들 비대화 여부 확인)
3. GitHub Actions CI 구조 확인: `npm run check:ci-structure`
