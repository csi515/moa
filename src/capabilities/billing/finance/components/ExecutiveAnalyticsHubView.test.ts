import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ExecutiveAnalyticsHubView } from './ExecutiveAnalyticsHubView';

describe('ExecutiveAnalyticsHubView Component', () => {
  it('renders honest unaggregated empty states when no metrics are provided', () => {
    const html = renderToStaticMarkup(
      React.createElement(ExecutiveAnalyticsHubView, { embedded: false })
    );

    assert.match(html, /경영 성과 분석/);
    assert.match(html, /회원 순증/);
    assert.match(html, /수납률/);
    assert.match(html, /피크타임 공간 가동률/);
    assert.match(html, /최근 6개월 성장 트렌드/);
    assert.match(html, /결제 수단 비율/);
    assert.match(html, /요일·시간대별 공간 가동률/);
    assert.match(html, /미집계/);
    assert.doesNotMatch(html, /1,010만원|92\.4%|98\.0%/);
  });

  it('renders injected metrics when analytics data is supplied', () => {
    const html = renderToStaticMarkup(
      React.createElement(ExecutiveAnalyticsHubView, {
        embedded: true,
        collectionRate: 88.5,
        monthlyTrend: [
          { month: '10월', totalStudents: 20, newStudents: 2, withdrawnStudents: 1, revenue: 300 },
          { month: '11월', totalStudents: 25, newStudents: 6, withdrawnStudents: 1, revenue: 420 },
        ],
        paymentDistribution: [
          { method: '카드', amount: 320, percentage: 76, color: '#4f46e5' },
          { method: '이체', amount: 100, percentage: 24, color: '#10b981' },
        ],
        heatmap: [{ day: '월', hour: 15, utilization: 85 }],
      })
    );

    assert.match(html, /25명/);
    assert.match(html, /88\.5%/);
    assert.match(html, /420만원/);
    assert.match(html, /85%/);
    assert.match(html, /\+25%/);
  });
});
