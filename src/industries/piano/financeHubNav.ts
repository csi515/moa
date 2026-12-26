import type { IndustryFinanceHubNav } from '@/core/industry/pluginTypes';

/** 피아노 재무 허브 — 현장 학원 친화적 용어 적용. 다른 업종 매니페스트에는 두지 않는다. */
export const pianoFinanceHubNav: IndustryFinanceHubNav = {
  title: '수납 관리 및 학원 장부',
  financeTabSegment: 'tuition',
  showLinkedBillingIncome: true,
  areas: [
    {
      id: 'billing',
      label: '수납 관리',
      hint: '수강료 · 교재·추가비 · 미납',
      entrySegment: 'tuition',
      menuLabel: '수납 관리 메뉴',
      segments: [
        { value: 'tuition', label: '수납 관리', description: '월 수강료 및 교재·추가비 통합 수납 처리' },
        { value: 'unpaid', label: '미납 관리', description: '미납 원생·금액을 확인하고 즉시 수납' },
      ],
    },
    {
      id: 'books',
      label: '학원 장부',
      hint: '수입 · 지출',
      entrySegment: 'income',
      menuLabel: '학원 장부 메뉴',
      segments: [
        { value: 'income', label: '수입·지출 장부', description: '학원 수입과 지출 내역을 한 테이블에서 통합 관리' },
      ],
    },
  ],
};
