import React from 'react';
import { EmptyState } from '@/shared/components/ui';

/**
 * 정비/수선 작업 지시서 (Work Order) 칸반 뷰 (Public API 하위호환 유지)
 * 실제 런타임 라우팅은 조합 계층(genericDefaultViewMap)에서 task_pipeline 엔진으로 직접 연결됩니다.
 */
export const WorkOrderKanbanView: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto w-full">
      <EmptyState
        title="정비·수리 작업 지시서 (Work Order)"
        description="통합 작업 공정 파이프라인(task_pipeline)을 통해 관리됩니다."
      />
    </div>
  );
};
