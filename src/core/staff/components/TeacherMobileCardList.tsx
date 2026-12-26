import type { FC } from 'react';
import { Edit, Loader2, Trash2 } from 'lucide-react';
import type { Teacher } from '@/types/teacher';
import type { StaffAccountStatus } from '@/core/staff/services/staffAccountService';
import { AccountStatusBadge } from '@/core/accounts/AccountStatusBadge';

interface TeacherMobileCardListProps {
  teachers: Teacher[];
  classes: Array<{ id: string; name: string; teacherId: string }>;
  students: Array<{ id: string; name: string; status: string; teacherId: string }>;
  canManageAccounts: boolean;
  statusLoading: boolean;
  invitingStaffId: string | null;
  resolveStatus: (teacher: Teacher) => StaffAccountStatus;
  formatSettlement: (teacher: Teacher) => string;
  onEdit: (teacher: Teacher) => void;
  onDelete: (teacher: Teacher) => void;
  onInvite: (teacher: Teacher) => void;
}

export const TeacherMobileCardList: FC<TeacherMobileCardListProps> = ({
  teachers,
  classes,
  students,
  canManageAccounts,
  statusLoading,
  invitingStaffId,
  resolveStatus,
  formatSettlement,
  onEdit,
  onDelete,
  onInvite,
}) => {
  return (
    <div className="md:hidden space-y-3">
      {teachers.map((t) => {
        const teacherClasses = classes.filter((c) => c.teacherId === t.id);
        const teacherStudents = students.filter(
          (s) => s.status === 'active' && s.teacherId === t.id
        );
        const accountStatus = resolveStatus(t);
        const isInviting = invitingStaffId === t.id;

        return (
          <div
            key={t.id}
            className="rounded-lg border border-slate-200 bg-white p-3.5 space-y-3 shadow-2xs"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className="w-9 h-9 rounded-md text-white font-bold text-xs flex items-center justify-center shrink-0"
                  style={{ backgroundColor: t.color || '#2563eb' }}
                >
                  {t.name.slice(0, 1)}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    {t.name}
                    {t.status === 'active' ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    ) : (
                      <span className="text-[10px] text-slate-500 bg-slate-100 px-1 rounded">
                        휴직
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {t.specialty || '전공 미입력'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(t)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md"
                  aria-label="정보 수정"
                >
                  <Edit className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(t)}
                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-slate-400 hover:text-rose-600 rounded-md"
                  aria-label="삭제"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">연락처</span>
                <span className="font-mono">{t.phone || '-'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">담당 현황</span>
                <span className="font-medium text-slate-800">
                  원생 {teacherStudents.length}명 · {teacherClasses.length}개 반
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">정산</span>
                <span className="font-medium text-slate-800">
                  {formatSettlement(t)}
                </span>
              </div>
            </div>

            {canManageAccounts && (
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <AccountStatusBadge status={accountStatus} loading={statusLoading} />
                {accountStatus === 'none' && (
                  <button
                    type="button"
                    onClick={() => onInvite(t)}
                    disabled={isInviting}
                    className="px-3 py-2 min-h-[44px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                  >
                    {isInviting ? <Loader2 className="w-3 h-3 animate-spin" /> : '계정 초대'}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
