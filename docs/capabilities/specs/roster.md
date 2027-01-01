# Capability 스펙: 고객·원생·회원 명부 (`roster`)

- **Capability ID**: `roster` (`src/capabilities/roster/`, UI 20 + Logic 26, 테스트 18)
- **성숙도 등급**: `VERIFIED`
- **제품 범위**: Moa 핵심

---

## 1. 업무 목적
직원/관리자 관점의 고객·원생·회원 목록(`StudentListView`), 상세(`StudentDetailModal`), 등록/수정(`StudentFormModal`), 일괄 등록(Bulk Import)을 담당합니다.

## 2. 데이터 모델 및 경계 주의
- **연계 테이블**: `core.customers`, `core.customer_join_requests` (Soft Delete `deleted_at` + `customers_hide_deleted` RLS 적용)
- **중복/경계 주의**: 기존 `src/capabilities/enrollment/` 디렉터리는 제거되었으며, `src/core/customer/`·`core/students/`에 잔존하는 학원 특화 로직(`billingMode` 등)은 향후 이관 대상입니다.
