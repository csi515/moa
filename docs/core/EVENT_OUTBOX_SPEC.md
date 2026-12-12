# 이벤트·Outbox·웹훅·알림 스펙 (`EVENT_OUTBOX_SPEC`)

- **관할 모듈**: `src/core/outbox/` (10소스/1테스트), `src/core/events/` (7소스/1테스트), `src/core/webhooks/` (1소스/1테스트), `src/core/push/` (5소스/0테스트), `src/core/notifications/` (7소스/2테스트)

---

## 1. Transactional Outbox (`core/outbox`)

- **DB 테이블**: `core.outbox_events`
- **핵심 RPC**: `claim_outbox_events`, `complete_outbox_event`, `fail_outbox_event`
- **동작**: 비즈니스 트랜잭션과 함께 Outbox 레코드를 기록하고, `outboxWorker.ts`가 `consumers.ts` 핸들러로 비동기 후속 작업(알림 발송, 외부 연동 등)을 안전하게 재시도·처리합니다.

---

## 2. 인메모리 도메인 이벤트 & 웹훅 (`core/events`, `core/webhooks`)

- `domainEventBus.ts` / `eventBus.ts` / `standardEvents.ts`: 프론트엔드/도메인 계층 내 느슨한 결합을 위한 표준 이벤트 계약입니다.
- `webhookGateway.ts`: 외부 리드 인제스트 요청의 HMAC 서명 검증을 담당합니다.

---

## 3. 푸시 및 고객 알림 (`core/push`, `core/notifications`)

- **앱 푸시 (`core/push`)**: `core.push_device_tokens` 테이블에 Capacitor 네이티브 디바이스 토큰을 등록·발송합니다.
- **웹 푸시 및 알림 (`core/notifications`)**: `core.customer_notifications`, `core.web_push_subscriptions` 기반으로 공지 배너(`AnnouncementBannerView.tsx`) 및 알림 드로어(`NotificationDrawer.tsx`)를 제공합니다.
