import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Clock,
  MessageSquare,
  CheckCircle2,
  FileText,
  User,
  Send,
  Sparkles,
  Pencil,
  Trash2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { useOptionalOrganization } from '../../organizations/OrganizationProvider';
import { useAuth } from '../../auth/AuthProvider';
import { usePermissions } from '../../auth/usePermissions';
import { getCoreClient } from '../../../lib/supabase';
import {
  listActivities,
  recordActivity,
  updateActivityContent,
  deleteActivity,
  type ActivityItem,
} from '../services/activityService';
import { PageListSkeleton } from '@/shared/components/ui/Skeleton';
import { Button, EmptyState, Input, PaginationBar } from '@/shared/components/ui';
import { openConfirmDialog, showToast } from '@/shared/feedback/uiFeedback';

export interface UniversalActivityTimelineViewProps {
  targetType: string;
  targetId: string;
  title?: string;
  onActivityAdded?: (item: ActivityItem) => void;
}

const TIMELINE_PAGE_SIZE = 5;

export const UniversalActivityTimelineView: React.FC<UniversalActivityTimelineViewProps> = ({
  targetType,
  targetId,
  title = '활동 타임라인 & 이력',
  onActivityAdded,
}) => {
  const orgContext = useOptionalOrganization();
  const { user } = useAuth();
  const { isOwner } = usePermissions();
  const organizationId = orgContext?.currentOrganization?.id || 'default_org';
  const currentUserId = user?.id ?? null;
  const currentUserName =
    (user?.user_metadata?.name as string | undefined)?.trim() ||
    user?.email?.split('@')[0] ||
    '관리자';

  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [newComment, setNewComment] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const commentInputRef = useRef<HTMLInputElement | null>(null);

  const supabaseClient = getCoreClient();

  const loadActivities = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const list = await listActivities(organizationId, targetType, targetId, supabaseClient);
      setActivities(list);
      setCurrentPage(1);
    } catch {
      setLoadError('활동 이력을 불러오지 못했습니다. 네트워크 상태를 확인한 뒤 다시 시도해 주세요.');
    } finally {
      setIsLoading(false);
    }
  }, [organizationId, targetType, targetId, supabaseClient]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  const totalPages = Math.max(1, Math.ceil(activities.length / TIMELINE_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedActivities = useMemo(() => {
    const start = (safePage - 1) * TIMELINE_PAGE_SIZE;
    return activities.slice(start, start + TIMELINE_PAGE_SIZE);
  }, [activities, safePage]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const added = await recordActivity(
        {
          organizationId,
          actorId: currentUserId,
          actorName: currentUserName,
          targetType,
          targetId,
          activityType: 'comment_added',
          title: '내부 메모 추가',
          content: newComment.trim(),
        },
        supabaseClient
      );

      setActivities((prev) => [added, ...prev]);
      setNewComment('');
      setCurrentPage(1);
      onActivityAdded?.(added);
    } catch (err) {
      showToast.error(err, '내부 메모 등록에 실패했습니다.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (item: ActivityItem) => {
    if (!item.id) return;
    setEditingId(item.id);
    setEditingText(item.content || '');
  };

  const handleSaveEdit = async (activityId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed || isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await updateActivityContent(
        organizationId,
        targetType,
        targetId,
        activityId,
        trimmed,
        supabaseClient
      );
      setActivities((prev) =>
        prev.map((a) => (a.id === activityId ? { ...a, content: trimmed } : a))
      );
      setEditingId(null);
      setEditingText('');
      showToast('내부 메모가 수정되었습니다.', 'success');
    } catch {
      showToast('메모 수정 중 오류가 발생했습니다.', 'error');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = (item: ActivityItem) => {
    if (!item.id) return;
    const activityId = item.id;
    openConfirmDialog({
      title: '내부 메모 삭제',
      message: '이 메모를 삭제하시겠습니까?',
      confirmText: '삭제',
      isDestructive: true,
      onConfirm: async () => {
        await deleteActivity(
          organizationId,
          targetType,
          targetId,
          activityId,
          supabaseClient
        );
        setActivities((prev) => prev.filter((a) => a.id !== activityId));
        showToast('내부 메모가 삭제되었습니다.', 'success');
      },
    });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'comment_added':
        return <MessageSquare className="w-3.5 h-3.5 text-blue-600" />;
      case 'status_changed':
        return <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />;
      case 'created':
        return <Sparkles className="w-3.5 h-3.5 text-amber-500" />;
      default:
        return <FileText className="w-3.5 h-3.5 text-slate-500" />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between border-b pb-3">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-800" />
          <span>{title}</span>
        </h3>
        <span className="text-xs text-slate-400">총 {activities.length}건</span>
      </div>

      {/* 신규 메모 작성 폼 */}
      <form onSubmit={handleAddComment} className="flex gap-2">
        <Input
          ref={commentInputRef}
          type="text"
          value={newComment}
          onChange={(e) => setNewComment(e.target.value)}
          placeholder="진행 상황이나 메모를 남겨보세요..."
          className="flex-1 text-xs min-h-[44px]"
        />
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!newComment.trim() || isSubmitting}
          isLoading={isSubmitting}
          leftIcon={<Send className="w-3.5 h-3.5" />}
          className="min-h-[44px] shrink-0"
        >
          등록
        </Button>
      </form>

      {/* 타임라인 피드 */}
      {isLoading ? (
        <div className="py-2">
          <PageListSkeleton rows={3} />
        </div>
      ) : loadError ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="md"
            onClick={() => void loadActivities()}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="min-h-[44px] shrink-0"
          >
            다시 시도
          </Button>
        </div>
      ) : activities.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="w-8 h-8" />}
          title="기록된 활동 이력이 없습니다"
          description="진행 상황이나 특이사항 메모를 남겨 이력을 관리해 보세요."
          action={{
            label: '첫 메모 작성하기',
            onClick: () => commentInputRef.current?.focus(),
            icon: <Pencil className="w-4 h-4" />,
          }}
          className="border-dashed"
        />
      ) : (
        <div className="space-y-4">
          <div className="relative pl-6 space-y-3 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {paginatedActivities.map((item) => {
              const isMemo = item.activityType === 'comment_added';
              const canManage =
                isMemo &&
                Boolean(item.id) &&
                (isOwner || (Boolean(currentUserId) && item.actorId === currentUserId));
              const isEditing = editingId === item.id;

              return (
                <div key={item.id} className="relative group">
                  <span className="absolute -left-6 top-0.5 w-5 h-5 rounded-full bg-white border border-slate-300 flex items-center justify-center shadow-xs">
                    {getActivityIcon(item.activityType)}
                  </span>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800">{item.title}</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span>{item.createdAt ? new Date(item.createdAt).toLocaleString('ko-KR') : ''}</span>
                        {canManage && !isEditing && (
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(item)}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-white rounded-lg transition-colors cursor-pointer"
                              title="메모 수정"
                              aria-label="메모 수정"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-white rounded-lg transition-colors cursor-pointer"
                              title="메모 삭제"
                              aria-label="메모 삭제"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {isEditing && item.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <Input
                          type="text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="flex-1 text-xs min-h-[44px] bg-white"
                          autoFocus
                        />
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          disabled={!editingText.trim() || isSavingEdit}
                          isLoading={isSavingEdit}
                          onClick={() => handleSaveEdit(item.id!)}
                          className="min-h-[44px] px-3 text-xs shrink-0"
                        >
                          저장
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="md"
                          onClick={() => {
                            setEditingId(null);
                            setEditingText('');
                          }}
                          className="min-h-[44px] px-3 text-xs text-slate-500 shrink-0"
                        >
                          취소
                        </Button>
                      </div>
                    ) : (
                      item.content && <p className="text-slate-600 whitespace-pre-wrap">{item.content}</p>
                    )}

                    {item.actorName && (
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5">
                        <User className="w-3 h-3" />
                        <span>{item.actorName}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {activities.length > TIMELINE_PAGE_SIZE && (
            <PaginationBar
              currentPage={safePage}
              totalItems={activities.length}
              pageSize={TIMELINE_PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      )}
    </div>
  );
};
