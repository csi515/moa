# 4. Moa-v2 디자인 및 인터랙션 모션 규칙 (Design & Motion Rules)

> **문서 버전:** 2.0.0  
> **상위 헌법:** [AGENTS.md](../../AGENTS.md)  
> **상세 가이드:** [3_COMMERCIAL_UX.md](./3_COMMERCIAL_UX.md)

---

## 1. 4단계 모션 위계 준수 (The 4-Tier Motion Contract)

Moa-v2의 인터랙션 모션은 사용자에게 즉각적 반응을 제공하되 업무 피로도를 최소화하도록 4단계 위계를 엄격히 준수한다.

```
Tier 1: 마이크로 피드백 (0~100ms)    → 버튼 탭, 토글 (active:scale-[0.98])
Tier 2: 공간/레이아웃 전환 (150~250ms) → 모달/드로어/바텀시트 물리 전환
Tier 3: 주의 및 에러 피드백 (200~300ms) → 폼 셰이크(animate-shake), 펄스 포커스
Tier 4: 성취/마일스톤 축하 (400~1000ms) → canvas-confetti, 완성 팝핑 (절제 적용)
```

1. **Tier 1 (0~100ms, 유틸리티 마이크로 피드백)**:
   - 버튼 터치(`active:scale-[0.98]`), 토글 스위치, 탭 전환 등 일상 조작은 딜레이 없이 즉각 반응하며 불필요한 이동 애니메이션을 금지한다.
2. **Tier 2 (150~250ms, 공간/레이아웃 전환)**:
   - 모달 팝업(`scale 0.95 -> 1` + fade, 200ms), 모바일·태블릿 바텀시트/사이드 드로어(방향 슬라이드, 200ms)는 물리적 방향성을 일관되게 유지한다.
   - 태블릿(768–1023) 앱 크롬은 폰과 동일하며, Desktop(`lg`+)에서만 영구 사이드바·스플릿 전환 모션을 적용한다. 뷰포트 티어는 [`3_COMMERCIAL_UX.md`](./3_COMMERCIAL_UX.md) §5.
3. **Tier 3 (200~300ms, 주의/경고 피드백)**:
   - 필수 입력값 누락 시 수평 셰이크(`animate-shake`, 좌우 4px 2~3회) 및 포커스 링 깜빡임으로 시선을 정확히 유도한다.
4. **Tier 4 (400~1000ms, 마일스톤 성취/축하)**:
   - 온보딩 완료, 신규 등록, 완강, 수강권 결제 등 핵심 비즈니스 마일스톤에만 `canvas-confetti`와 축하 배지를 절제하여 적용한다 (일상 출결 체크 시 남발 금지).

---

## 2. 디자인 시스템 토큰 및 가독성 규칙

1. **고정폭 숫자(Tabular Figures) 적용**:
   - 금액, 원생 수, 잔여 횟수 등 변동 숫자는 레이아웃 덜컹거림(Jitter)을 방지하기 위해 `tabular-nums` 또는 `font-mono`를 필수로 적용한다.
2. **시맨틱 컬러 체계 및 버튼·탭 통일 규정 (Role-Based Color Contract)**:
   - 임의의 HEX 코드나 호출부 인라인 `bg-slate-900` 오버라이드 사용을 금지하고, **역할별 시맨틱 토큰**을 공통 프리미티브(`Button`, `TabBar`, `FilterTabs`, `SegmentedControl`)로만 제어한다:
     - `Primary (핵심 실행)`: 부드러운 블루 (`Button variant="primary"`, `bg-blue-500 hover:bg-blue-600`) — 화면당 핵심 등록·저장·수납·승인 1~2개 액션에만 사용
     - `Secondary / Outline (보조·수정·취소)`: 화이트/연회색 (`Button variant="outline"` / `secondary"`) — 다수의 수정·보기·취소 버튼이 시선을 분산시키지 않도록 사용
     - `Active Tab / Filter (활성 탭·필터)`: 연파랑 틴트 (`TabBar`, `FilterTabs` 기본 `bg-blue-50 text-blue-700 border-blue-200/80` / `SegmentedControl` `bg-white text-blue-600`) — 버튼과 색이 겹치지 않도록 가볍고 친근한 틴트 유지
     - `Success`: Emerald (`bg-emerald-50` 배지, 승인·완납·출석)
     - `Warning`: Amber (`bg-amber-50` 배지, 만료 임박·재고 부족)
     - `Danger`: Rose (`bg-rose-600` / `bg-rose-50`, 삭제·퇴원·미납)
     - `Neutral`: Slate (본문, 카드, 보조 텍스트)
   - **오버라이드 금지**: 공통 `<Button>`, `<FilterTabs>`, `<SegmentedControl>` 호출부에 `className="... bg-slate-900 ..."` 또는 `activeClassName="bg-slate-900 ..."`처럼 검은색을 덧씌우는 것을 금지한다.
3. **모션 접근성 (Reduced Motion)**:
   - OS 모션 줄이기(`prefers-reduced-motion`) 환경에서는 스케일/슬라이드 모션을 단순 페이드(`opacity`) 또는 즉시 전환으로 완화한다.
   - `src/index.css`의 `@media (prefers-reduced-motion: reduce)` 전역 규칙과 `App.tsx`의 `<MotionConfig reducedMotion="user">`를 통해 일괄 보장한다.

---

## 3. 인터랙션 엔지니어링 디테일 (Design Engineering Craft)

1. **커스텀 이징 및 진입·퇴장 비대칭**:
   - 기본 `linear`/`ease` 대신 자연스러운 감속 커브(`--ease-out-expo: cubic-bezier(0.22, 1, 0.36, 1)`)를 사용한다.
   - 오버레이(모달·드로어·토스트)는 진입보다 퇴장을 더 빠르게(예: 진입 200ms / 퇴장 150ms) 처리해 조작 지연감을 줄인다.
2. **GPU 친화적 속성 제한 (`transition-all` 지양)**:
   - `width`, `height`, `top`, `left` 등 레이아웃 재계산(Reflow)을 유발하는 속성 애니메이션을 금지하고, `transform`, `opacity`, 색상 속성 위주로 전환한다.
3. **터치/호버 분리 (Sticky Hover 방지)**:
   - 모바일·태블릿 터치 장치에서 `:hover` 효과가 탭 후 눌린 채로 남지 않도록, CSS `@custom-variant hover` / `@media (hover: hover)` 또는 명시적 `active:` 피드백과 조합해 사용한다.

---

## 4. UI 품질 감사 체크리스트

- 신규 화면 개발 후 및 레거시(`LEGACY_*_BASELINE`) 이주 시 [UI_AUDIT_CHECKLIST.md](./UI_AUDIT_CHECKLIST.md)로 접근성·폼·오버플로우·모션 항목을 점검한다.
