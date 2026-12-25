import React, { useMemo, useState } from 'react';
import type { Consultation } from '@/capabilities/consultation/types';
import { Edit, Plus, Trash2 } from 'lucide-react';
import { useModuleLabels } from '@/core/labels';
import { Input, Modal, PaginationBar, Select } from '@/shared/components/ui';
import { Button, StatusBadge } from '@/shared/components';

interface StudentDetailConsultationsTabProps {
  allConsultations: Consultation[];
  isAddCstOpen: boolean;
  setIsAddCstOpen: (open: boolean) => void;
  editingConsultation?: Consultation | null;
  onOpenCreate?: () => void;
  onOpenEdit?: (cst: Consultation) => void;
  onCloseModal?: () => void;
  onDeleteConsultation?: (cst: Consultation) => void;
  canManageConsultation?: (cst: Consultation) => boolean;
  newCstType: Consultation['type'];
  setNewCstType: (type: Consultation['type']) => void;
  newCstContent: string;
  setNewCstContent: (content: string) => void;
  newCstResult: string;
  setNewCstResult: (result: string) => void;
  newCstNextDate: string;
  setNewCstNextDate: (date: string) => void;
  onSaveConsultation: (e: React.FormEvent) => void;
}

export const StudentDetailConsultationsTab: React.FC<StudentDetailConsultationsTabProps> = ({
  allConsultations,
  isAddCstOpen,
  setIsAddCstOpen,
  editingConsultation,
  onOpenCreate,
  onOpenEdit,
  onCloseModal,
  onDeleteConsultation,
  canManageConsultation,
  newCstType,
  setNewCstType,
  newCstContent,
  setNewCstContent,
  newCstResult,
  setNewCstResult,
  newCstNextDate,
  setNewCstNextDate,
  onSaveConsultation,
}) => {
  const handleClose = () => (onCloseModal ? onCloseModal() : setIsAddCstOpen(false));
  const handleCreate = () => (onOpenCreate ? onOpenCreate() : setIsAddCstOpen(true));
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular;
  const contactLabel = labels.contact.singular;
  const pageSize = 5;
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(allConsultations.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedConsultations = useMemo(
    () => allConsultations.slice((safePage - 1) * pageSize, safePage * pageSize),
    [allConsultations, safePage]
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-slate-900">상담 기록</h4>
          <p className="text-xs text-slate-500">{contactLabel} 및 {customerLabel}과의 상담 이력</p>
        </div>
        <Button
          variant="primary"
          size="sm"
          onClick={handleCreate}
          leftIcon={<Plus className="w-3.5 h-3.5" />}
        >
          상담 기록 작성
        </Button>
      </div>

      <Modal
        isOpen={isAddCstOpen}
        onClose={handleClose}
        title={editingConsultation ? '상담 기록 수정' : '새 상담 기록 작성'}
        description={`${customerLabel} 또는 ${contactLabel}와의 상담 내용을 기록합니다.`}
        maxWidth="lg"
        intent="form"
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleClose}
            >
              취소
            </Button>
            <Button
              type="submit"
              form="student-consultation-form"
              variant="primary"
              size="sm"
            >
              {editingConsultation ? '수정 저장' : '저장'}
            </Button>
          </div>
        }
      >
        <form id="student-consultation-form" onSubmit={onSaveConsultation} className="p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">상담 유형</label>
              <Select
                selectSize="sm"
                value={newCstType}
                onChange={(e) => setNewCstType(e.target.value as Consultation['type'])}
                aria-label="상담 유형"
              >
                <option value="parent">{contactLabel} 상담</option>
                <option value="student">{customerLabel} 상담</option>
                <option value="career">진로/입시 상담</option>
                <option value="learning">학습/진도 상담</option>
                <option value="other">기타</option>
              </Select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">다음 상담 예정일</label>
              <Input
                type="date"
                aria-label="다음 상담 예정일"
                value={newCstNextDate}
                onChange={(e) => setNewCstNextDate(e.target.value)}
                className="w-full text-xs min-h-[36px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">상담 내용</label>
              <textarea
                rows={3}
                placeholder="상담 내용을 자세히 기록하세요..."
                value={newCstContent}
                onChange={(e) => setNewCstContent(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl resize-none text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-700 block mb-1">상담 결과 및 후속 조치</label>
              <Input
                type="text"
                placeholder="합의된 내용 또는 후속 조치..."
                value={newCstResult}
                onChange={(e) => setNewCstResult(e.target.value)}
                className="w-full text-xs min-h-[38px]"
              />
            </div>
          </div>
        </form>
      </Modal>

      {allConsultations.length === 0 ? (
        <p className="text-xs text-slate-500 p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
          등록된 상담 기록이 없습니다.
        </p>
      ) : (
        <div className="space-y-3">
          {pagedConsultations.map((cst) => (
            <div key={cst.id} className="p-4 rounded-xl bg-white border border-slate-200 space-y-2 text-xs shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{cst.date}</span>
                  <StatusBadge status="neutral" size="sm">
                    {cst.type === 'parent'
                      ? `${contactLabel} 상담`
                      : cst.type === 'student'
                      ? `${customerLabel} 상담`
                      : cst.type === 'learning'
                      ? '학습 진도'
                      : cst.type === 'career'
                      ? '진로/입시'
                      : '일반'}
                  </StatusBadge>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 font-medium">상담자: {cst.counselorName}</span>
                  {(canManageConsultation ? canManageConsultation(cst) : true) && (
                    <div className="flex items-center gap-1">
                      {onOpenEdit && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onOpenEdit(cst)}
                          leftIcon={<Edit className="w-3 h-3" />}
                          className="min-h-0 h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900"
                          aria-label={`${cst.date} 상담 기록 수정`}
                        >
                          수정
                        </Button>
                      )}
                      {onDeleteConsultation && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onDeleteConsultation(cst)}
                          leftIcon={<Trash2 className="w-3 h-3" />}
                          className="min-h-0 h-7 px-2 text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                          aria-label={`${cst.date} 상담 기록 삭제`}
                        >
                          삭제
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <p className="text-slate-800 leading-relaxed">{cst.content}</p>
              {cst.result && (
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-700">
                  <strong>결과/조치:</strong> {cst.result}
                </div>
              )}
              {cst.nextDate && (
                <p className="text-[11px] text-slate-600 font-medium flex items-center gap-1">
                  <span>📅 다음 상담 예정:</span>
                  <span className="font-bold text-slate-900">{cst.nextDate}</span>
                </p>
              )}
            </div>
          ))}
          {allConsultations.length > pageSize && (
            <PaginationBar
              currentPage={safePage}
              totalItems={allConsultations.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
            />
          )}
        </div>
      )}
    </div>
  );
};
