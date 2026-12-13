import React, { useState } from 'react';
import { useOpsTable } from '@/hooks/useOpsTable';
import { readOpsRuntimeSettings } from '@/core/capabilities/opsRuntimeSettings';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantTerms } from '@/core/i18n';
import { PageListSkeleton, Button, Input, StatusBadge } from '@/shared/components/ui';
import { showToast } from '@/shared/feedback/uiFeedback';

type SeatRoomRow = {
  id: string;
  name: string;
  capacity: number;
  status: string;
  department_id?: string | null;
};

export interface SeatRoomManagementViewProps {
  title?: string;
  subtitle?: string;
  roomLabel?: string;
  defaultCapacity?: number;
}

export const SeatRoomManagementView: React.FC<SeatRoomManagementViewProps> = ({
  title,
  subtitle,
  roomLabel,
  defaultCapacity,
}) => {
  const { t } = useTenantTerms();
  const spaceTerm = t('space', '공간');
  const resolvedTitle = title ?? `${spaceTerm}·좌석 현황`;
  const resolvedSubtitle = subtitle ?? `${spaceTerm}·좌석을 등록하고 예약 캘린더와 분리해 관리합니다.`;
  const resolvedRoomLabel = roomLabel ?? `${spaceTerm}·좌석`;

  const { currentOrganization } = useOrganization();
  const runtime = readOpsRuntimeSettings(
    (currentOrganization?.settings ?? null) as Record<string, unknown> | null,
  );
  const { rows, loading, error, create, update } = useOpsTable<SeatRoomRow>('seat_rooms');
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState(String(defaultCapacity ?? runtime.seat_capacity_default ?? 1));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCapacity, setEditCapacity] = useState('1');

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <header>
        <h1 className="text-xl font-bold text-slate-900 truncate">{resolvedTitle}</h1>
        <p className="text-sm text-slate-500">{resolvedSubtitle}</p>
      </header>
      {loading ? <PageListSkeleton rows={4} message="좌석 목록 로딩" /> : null}
      {error ? <p className="text-sm text-rose-600">{error}</p> : null}
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          if (isSubmitting || !name.trim()) return;
          setIsSubmitting(true);
          void create({
            name: name.trim(),
            capacity: Math.max(1, Number(capacity) || 1),
            status: 'available',
            department_id: null,
          })
            .then(() => {
              setName('');
              showToast(`${resolvedRoomLabel}이(가) 등록되었습니다.`, 'success');
            })
            .catch(() => {
              showToast('등록에 실패했습니다.', 'error');
            })
            .finally(() => {
              setIsSubmitting(false);
            });
        }}
      >
        <div className="min-w-[200px] flex-1">
          <Input
            placeholder={`${resolvedRoomLabel} 이름`}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="w-24">
          <Input
            type="number"
            min={1}
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
            aria-label="정원"
          />
        </div>
        <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
          {isSubmitting ? '추가 중...' : '추가'}
        </Button>
      </form>
      <ul className="space-y-2">
        {rows.map((row) => {
          const isEditing = editingId === row.id;
          const nextStatus = row.status === 'available' ? 'maintenance' : 'available';
          return (
            <li key={row.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border p-3 text-sm">
              {isEditing ? (
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="flex-1 min-w-[140px]"
                  />
                  <Input
                    type="number"
                    min={1}
                    value={editCapacity}
                    onChange={(e) => setEditCapacity(e.target.value)}
                    className="w-20"
                  />
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    disabled={isSubmitting || !editName.trim()}
                    onClick={() => {
                      if (isSubmitting || !editName.trim()) return;
                      setIsSubmitting(true);
                      void update(row.id, {
                        name: editName.trim(),
                        capacity: Math.max(1, Number(editCapacity) || 1),
                      })
                        .then(() => {
                          setEditingId(null);
                          showToast('수정되었습니다.', 'success');
                        })
                        .catch(() => showToast('수정에 실패했습니다.', 'error'))
                        .finally(() => setIsSubmitting(false));
                    }}
                  >
                    저장
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => setEditingId(null)}>
                    취소
                  </Button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-medium truncate">{row.name}</span>
                    <StatusBadge
                      status={row.status === 'available' ? 'success' : 'warning'}
                    >
                      {row.status === 'available' ? '이용 가능' : '점검 중'}
                    </StatusBadge>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-500 tabular-nums">정원 {row.capacity}명</span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => {
                        setEditingId(row.id);
                        setEditName(row.name);
                        setEditCapacity(String(row.capacity));
                      }}
                    >
                      수정
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isSubmitting}
                      onClick={() => {
                        if (isSubmitting) return;
                        setIsSubmitting(true);
                        void update(row.id, { status: nextStatus })
                          .then(() => showToast('상태가 변경되었습니다.', 'info'))
                          .catch(() => showToast('상태 변경에 실패했습니다.', 'error'))
                          .finally(() => setIsSubmitting(false));
                      }}
                    >
                      {row.status === 'available' ? '점검 전환' : '이용 재개'}
                    </Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </main>
  );
};
