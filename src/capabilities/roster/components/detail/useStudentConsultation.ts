import { useState } from 'react';
import { openConfirmDialog, showToast } from '@/shared/feedback/uiFeedback';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { getPrimaryGuardian } from '@/core/parent';
import type { CanonicalConsultationType, CustomerId } from '@/shared/kernel';
export interface ConsultationRecordLike {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  type: CanonicalConsultationType;
  content: string;
  result: string;
  nextDate?: string;
  parentName?: string;
  counselorId: string;
  counselorName: string;
}

export interface UseStudentConsultationParams {
  student: {
    id: CustomerId;
    name: string;
    parentName?: string;
    teacherId?: string;
  };
  currentUser: { id?: string; name: string };
  isOwnerOrAdmin?: boolean;
  contactSingularLabel: string;
  counselorId?: string;
  onSaveConsultation?: (data: {
    id?: string;
    studentId: string;
    studentName: string;
    parentName: string;
    date: string;
    type: CanonicalConsultationType;
    content: string;
    result: string;
    nextDate?: string;
    counselorId: string;
    counselorName: string;
  }) => void;
  onDeleteConsultation?: (id: string) => boolean | void;
}

export function useStudentConsultation({
  student,
  currentUser,
  isOwnerOrAdmin = false,
  contactSingularLabel,
  counselorId = '',
  onSaveConsultation,
  onDeleteConsultation,
}: UseStudentConsultationParams) {
  const [isAddCstOpen, setIsAddCstOpen] = useState(false);
  const [editingConsultation, setEditingConsultation] = useState<ConsultationRecordLike | null>(null);
  const [newCstType, setNewCstType] = useState<CanonicalConsultationType>('learning');
  const [newCstContent, setNewCstContent] = useState('');
  const [newCstResult, setNewCstResult] = useState('');
  const [newCstNextDate, setNewCstNextDate] = useState('');

  const openCreateConsultation = () => {
    setEditingConsultation(null);
    setNewCstType('learning');
    setNewCstContent('');
    setNewCstResult('');
    setNewCstNextDate('');
    setIsAddCstOpen(true);
  };

  const openEditConsultation = (cst: ConsultationRecordLike) => {
    setEditingConsultation(cst);
    setNewCstType(cst.type);
    setNewCstContent(cst.content || '');
    setNewCstResult(cst.result || '');
    setNewCstNextDate(cst.nextDate || '');
    setIsAddCstOpen(true);
  };

  const closeConsultationModal = () => {
    setIsAddCstOpen(false);
    setEditingConsultation(null);
  };

  const canManageConsultation = (cst: ConsultationRecordLike): boolean => {
    if (isOwnerOrAdmin) return true;
    if (currentUser.id && (cst.counselorId === currentUser.id || student.teacherId === currentUser.id)) {
      return true;
    }
    if (counselorId && (cst.counselorId === counselorId || student.teacherId === counselorId)) {
      return true;
    }
    if (currentUser.name && cst.counselorName === currentUser.name) {
      return true;
    }
    return false;
  };

  const handleSaveConsultation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCstContent.trim()) {
      showToast('상담 내용을 입력해주세요.', 'warning');
      return;
    }
    if (!onSaveConsultation) {
      showToast('상담 저장 함수가 설정되지 않았습니다.', 'error');
      return;
    }
    const isEditing = Boolean(editingConsultation);
    onSaveConsultation({
      ...(editingConsultation ? { id: editingConsultation.id } : {}),
      studentId: student.id,
      studentName: student.name,
      parentName:
        editingConsultation?.parentName ||
        getPrimaryGuardian(student.id)?.parentName ||
        student.parentName ||
        contactSingularLabel,
      date: editingConsultation?.date || todayIsoLocal(),
      type: newCstType,
      content: newCstContent.trim(),
      result: newCstResult.trim(),
      nextDate: newCstNextDate || undefined,
      counselorId: editingConsultation?.counselorId || counselorId,
      counselorName: editingConsultation?.counselorName || currentUser.name,
    });
    showToast(
      isEditing ? '상담 기록이 수정되었습니다.' : '상담 기록이 저장되었습니다.',
      'success'
    );
    closeConsultationModal();
    setNewCstContent('');
    setNewCstResult('');
    setNewCstNextDate('');
  };

  const handleDeleteConsultation = (cst: ConsultationRecordLike) => {
    if (!onDeleteConsultation) return;
    openConfirmDialog({
      title: '상담 기록 삭제',
      message: `${cst.date} 상담 기록을 삭제하시겠습니까? 삭제 후 복구할 수 없습니다.`,
      confirmText: '삭제',
      cancelText: '취소',
      isDestructive: true,
      onConfirm: () => {
        onDeleteConsultation(cst.id);
        showToast('상담 기록이 삭제되었습니다.', 'success');
      },
    });
  };

  return {
    isAddCstOpen,
    setIsAddCstOpen,
    editingConsultation,
    openCreate: openCreateConsultation,
    openEdit: openEditConsultation,
    closeModal: closeConsultationModal,
    canManage: canManageConsultation,
    newCstType,
    setNewCstType,
    newCstContent,
    setNewCstContent,
    newCstResult,
    setNewCstResult,
    newCstNextDate,
    setNewCstNextDate,
    onSave: handleSaveConsultation,
    onDelete: handleDeleteConsultation,
  };
}
