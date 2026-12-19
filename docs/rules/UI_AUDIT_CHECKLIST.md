# Moa-v2 UI 품질 감사 체크리스트 (UI Audit Checklist)

> **목적:** `web-design-guidelines` 및 `emil-design-eng` 핵심 원칙을 Moa-v2 상용 규격([3_COMMERCIAL_UX.md](./3_COMMERCIAL_UX.md), [4_DESIGN_AND_MOTION.md](./4_DESIGN_AND_MOTION.md))에 맞춰 정리한 실무 점검표.
> **사용 시점:** 신규 화면/컴포넌트 PR 전, 또는 `LEGACY_*_BASELINE` 레거시 이주 시 `파일:라인` 단위로 결함을 점검할 때 사용한다.

---

## 1. 접근성 & 키보드 포커스 (Accessibility & Focus)

- [ ] 모든 인터랙티브 요소에 `:focus-visible` 링이 명확히 보이는가? (`outline-none`만 단독 사용 금지)
- [ ] 아이콘 전용 버튼(`size="icon-sm" | "icon-md"`, 닫기 `X` 등)에 `aria-label`이 지정되어 있는가?
- [ ] 모달/드로어는 `Modal` / `FormModal` / `SideDrawer`를 사용해 포커스 트랩, `Escape` 닫기, 닫힘 후 트리거 포커스 복귀가 동작하는가?
- [ ] 터치 타깃이 모바일/태블릿에서 최소 `44×44px` 이상 확보되었는가? (`Button` `size="md"` 이상)

---

## 2. 폼 & 입력 UX (Forms & Inputs)

- [ ] 전화번호(`inputMode="tel"`), 숫자/금액(`inputMode="numeric"`), 이메일(`type="email"`) 등 모바일 가상 키보드 타입이 적절한가?
- [ ] 로그인/회원가입/계정 폼에 적절한 `autoComplete`가 설정되어 있는가?
- [ ] 입력 오류 시 에러 메시지가 필드와 연결되어 있고(`FormField`), 제출 버튼에 이중 제출 락(`isLoading` / `disabled`)이 걸려 있는가?
- [ ] 미저장 변경사항이 있는 폼 모달은 `intent="form" dirty={...}`로 이탈 확인이 동작하는가?

---

## 3. 텍스트 오버플로우 & 타이포그래피 (Overflow & Typography)

- [ ] flex/grid 자식 요소 내 긴 이름·제목·메모에 `min-w-0` + `truncate` 또는 줄바꿈 처리가 되어 레이아웃이 밀리지 않는가?
- [ ] 금액, 원생 수, 잔여 횟수, 시간 등 변동 숫자에 `tabular-nums` (또는 `Money` 컴포넌트)가 적용되어 있는가?
- [ ] 한글/문구 줄바꿈 시 불필요한 단어 중간 끊김이나 버튼 줄바꿈(`whitespace-nowrap`) 깨짐이 없는가?

---

## 4. 모션 & 인터랙션 (Motion & Interaction)

- [ ] `transition-all` 및 레이아웃 속성(`width`, `height`, `top`, `left`) 애니메이션 대신 `transform`, `opacity`, 색상 전환만 사용하는가?
- [ ] 진입보다 퇴장이 빠르거나 간결하며, 커스텀 이징(`--ease-out-expo` 등)을 일관되게 사용하는가?
- [ ] `prefers-reduced-motion: reduce` 환경에서 불필요한 이동·확대 모션이 억제되는가?

---

## 5. Moa-v2 공통 프리미티브 & 4-State (Moa-v2 Standards)

- [ ] 인라인 `fixed inset-0` 오버레이, raw `<button>`/`<input>`, 로컬 상태 배지 대신 `@/shared/components/ui/` 프리미티브를 사용하는가?
- [ ] Loading(Skeleton) · Empty(Actionable CTA) · Error(Retry) · Data 4대 상태가 모두 구현되어 있는가?
- [ ] Phone(`<768`) · Tablet(`768~1023`) · Desktop(`≥1024`) 뷰포트 티어에서 컨테이너(`DESKTOP_CONTAINERS`)와 그리드(`RESPONSIVE_GRIDS`)가 깨지지 않는가?
