# Capability 스펙: 상품·판매·재고·포인트 (`commerce`)

- **Capability ID**: `commerce` (`src/capabilities/commerce/`, Logic 40파일)
- **성숙도 등급**: `VERIFIED` (14개 테이블, 8개 RPC)
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
상품 카탈로그(`catalog`), POS 판매 원장(`saleLedger`), 반품, 재고 수불(`stock`), 포인트/로열티(`loyalty`)를 단일 트랜잭션 체계로 제공합니다.

## 2. 데이터 모델 및 중복 주의
- **소유 테이블 (14종)**: `core.products`, `core.product_variants`, `core.sales`, `core.sale_items`, `core.sale_returns`, `core.sale_return_items` 등
- **중복 주의**: `src/capabilities/inventory/`는 `inventory_items` 테이블이 마이그레이션에 없는 `PARTIAL`(유령 테이블) 상태이므로, **재고·상품 관리는 반드시 `commerce`를 사용**합니다.
- **Core Shim**: 기존 `src/core/{commerce,inventory,loyalty,product,sales}` re-export Shim은 모두 제거되었습니다. 직접 `@/capabilities/commerce`를 사용합니다.
