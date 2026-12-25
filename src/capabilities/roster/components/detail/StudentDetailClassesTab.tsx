import React, { useEffect, useState } from 'react';
import type { ClassItem } from '@/types/classItem';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { useModuleLabels } from '@/core/labels';
import { Button } from '@/shared/components/ui';
import { Check, Edit, Save, X } from 'lucide-react';

interface StudentDetailClassesTabProps {
  enrolledClasses: ClassItem[];
  allClasses?: ClassItem[];
  onSaveClasses?: (classIds: string[]) => Promise<void> | void;
  canEditStudent?: boolean;
}

export const StudentDetailClassesTab: React.FC<StudentDetailClassesTabProps> = ({
  enrolledClasses,
  allClasses = [],
  onSaveClasses,
  canEditStudent = true,
}) => {
  const { setActiveTab } = useApp();
  const labels = useModuleLabels();
  const serviceLabel = labels.service.singular;
  const customerLabel = labels.customer.singular;

  const [isEditing, setIsEditing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    enrolledClasses.map((c) => c.id)
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setSelectedIds(enrolledClasses.map((c) => c.id));
    }
  }, [enrolledClasses, isEditing]);

  const toggleClass = (classId: string) => {
    setSelectedIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleSave = async () => {
    if (!onSaveClasses || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveClasses(selectedIds);
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setSelectedIds(enrolledClasses.map((c) => c.id));
    setIsEditing(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-bold text-slate-900">정규 {serviceLabel} 일정</h4>
        {canEditStudent && onSaveClasses && allClasses.length > 0 && (
          isEditing ? (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCancel}
                leftIcon={<X className="w-3.5 h-3.5" />}
                className="text-xs font-bold"
              >
                취소
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSave}
                disabled={isSaving}
                leftIcon={<Save className="w-3.5 h-3.5" />}
                className="text-xs font-bold"
              >
                {isSaving ? '저장 중…' : '저장'}
              </Button>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              leftIcon={<Edit className="w-3.5 h-3.5" />}
              className="text-xs font-bold text-slate-700"
            >
              {serviceLabel} 수정
            </Button>
          )
        )}
      </div>

      {isEditing ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {allClasses.map((cls) => {
            const checked = selectedIds.includes(cls.id);
            return (
              <Button
                key={cls.id}
                type="button"
                variant="ghost"
                onClick={() => toggleClass(cls.id)}
                className={`w-full h-auto p-3.5 rounded-2xl border text-left transition-all cursor-pointer [&>span]:w-full [&>span]:justify-between [&>span]:items-center [&>span]:gap-3 ${
                  checked
                    ? 'bg-slate-900/5 border-slate-900 ring-1 ring-slate-900/15'
                    : 'bg-white border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900 truncate">{cls.name}</span>
                    {cls.room && (
                      <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                        {cls.room}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">
                    {(cls.daysOfWeek || []).join(', ')} · {cls.startTime}–{cls.endTime}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    담당: {cls.teacherName || '-'}
                  </p>
                </div>
                <span
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 ${
                    checked
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-300'
                  }`}
                >
                  {checked && <Check className="w-3.5 h-3.5" />}
                </span>
              </Button>
            );
          })}
        </div>
      ) : enrolledClasses.length === 0 ? (
        <div className="text-center p-8 bg-slate-50 rounded-2xl space-y-2">
          <p className="text-xs text-slate-500">
            배정된 {serviceLabel}이 없습니다.
          </p>
          {canEditStudent && onSaveClasses && allClasses.length > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="text-xs font-bold text-slate-700"
            >
              {serviceLabel} 배정하기
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setActiveTab('classes')}
              className="text-xs font-bold text-slate-700"
            >
              {serviceLabel} 관리로 이동
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {enrolledClasses.map((cls) => (
            <div key={cls.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <h5 className="font-bold text-sm text-slate-900">{cls.name}</h5>
                <span className="text-[11px] font-semibold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200/70">
                  {cls.room}
                </span>
              </div>
              <p className="text-xs text-slate-600">
                요일: <strong>{(cls.daysOfWeek || []).join(', ')}</strong> · {cls.startTime}–{cls.endTime}
              </p>
              <p className="text-xs text-slate-500">
                선생님: {cls.teacherName || '-'} · 교재: {cls.textbook || '-'}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
