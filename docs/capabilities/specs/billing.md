# Capability 스펙: 수납·청구 (`billing`)

- **Capability ID**: `billing` (`src/capabilities/billing/`)
- **성숙도 등급**: `VERIFIED` (UI 22 + Logic 55, 단위 테스트 24 + 외부 6)
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
업종과 무관하게 청구서 발행, 복합 결제(현금/카드/예치금/포인트), 미수금 관리, 환불 및 정산 원장을 처리합니다.

## 2. 데이터 모델 및 보안
- **소유 테이블**: `core.payments`, `core.invoices`, `core.monthly_ledger_closings` (테넌트 `organization_id` 격리 + RLS 적용)
- **원자적 RPC**: `record_combined_payment` 등 3개 결제 RPC + `close_monthly_ledger` / `reopen_monthly_ledger` (`20261231000000_piano_monthly_ledger_closing.sql`, `SELECT ... FOR UPDATE` 행 잠금 및 멱등 처리)
- **월 마감 서비스**: `src/capabilities/billing/finance/services/monthlyLedgerClosingService.ts`
- **캐시 동기화**: RPC 호출 후 반드시 `crossCacheBridge` 호출

## 3. 주의사항 (중복/Alias)
- `src/capabilities/finance/` (`DEPRECATED`, manifest 없음)와 `src/capabilities/billing_invoicing/` (`DEPRECATED`, `localStorage` 전용)는 사용하지 않습니다.
- `CAPABILITY_ALIASES`에 `billing -> billing_invoicing` 역전 매핑이 존재하므로 코드 참조 시 `src/capabilities/billing/`을 직접 사용합니다.
