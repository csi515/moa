import React, { useMemo, useState } from 'react';
import { useWorkUi as useApp } from '@/shared/navigation/useWorkUi';
import { usePermissions } from '@/core/auth/usePermissions';
import { getCustomerLabel } from '@/core/industry/industryUi';
import { useModuleLabels } from '@/core/labels';
import { useOrganization } from '@/core/organizations/OrganizationProvider';
import { useTenantCustomers } from '@/core/query/useTenantEntities';
import { useStorageRefresh } from '@/hooks/useStorageRefresh';
import { STORAGE_KEYS } from '@/services/adapters/storageKeys';
import { formatGuardianRelationship, searchParents } from '../guardianHelpers';
import type { GuardianRelationship } from '@/core/parent/types';
import { StorageService } from '@/services/storage';
import { formatPhone, getLevelColor } from '@/utils/formatters';
import { PageHeader, FilterBar, SearchField, EmptyState, Select } from '@/shared/components';
import { Modal } from '@/shared/components/ui/Modal';
import {
  UserSquare2,
  Phone,
  Users,
  UserPlus,
} from 'lucide-react';

export const ParentManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { setSelectedStudentId, setActiveTab, showToast, triggerRefresh } = useApp();
  const refreshKey = useStorageRefresh([
    STORAGE_KEYS.PARENTS,
    STORAGE_KEYS.STUDENTS,
    STORAGE_KEYS.PARENT_STUDENT_LINKS,
  ]);
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular || getCustomerLabel(industry);
  const contactLabel = labels.contact.singular;
  const contactManagement = labels.contact.management;
  const { currentOrganization } = useOrganization();

  const [searchQuery, setSearchQuery] = useState('');

  // 신규 학부모 등록 모달 상태
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    studentId: '',
    relationship: 'mother' as GuardianRelationship,
    isPrimary: true,
    notes: '',
  });

  const parents = StorageService.getParents();
  const { data: students } = useTenantCustomers(currentOrganization?.id);
  const activeStudents = useMemo(() => students.filter((s) => s.status === 'active'), [students]);
  const parentLinks = StorageService.getParentStudentLinks();

  const getChildRelationship = (parentId: string, studentId: string) => {
    const link = parentLinks.find((l) => l.parentId === parentId && l.studentId === studentId);
    return link ? formatGuardianRelationship(link.relationship) : null;
  };

  const filteredParents = searchParents(searchQuery);

  const handleStudentClick = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActiveTab('students');
  };

  const handleSaveParent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim() || !formData.studentId) {
      showToast(`성함, 연락처, 연결할 ${customerLabel}을(를) 모두 입력 및 선택해 주세요.`, 'warning');
      return;
    }

    const selectedStudent = students.find((s) => s.id === formData.studentId);
    if (!selectedStudent) {
      showToast(`선택한 ${customerLabel}을(를) 찾을 수 없습니다.`, 'error');
      return;
    }

    // 1. 학부모 데이터 저장
    const savedParent = StorageService.saveParent({
      name: formData.name.trim(),
      phone: formData.phone.trim(),
      email: formData.email.trim() || undefined,
      notes: formData.notes.trim() || undefined,
      studentIds: [selectedStudent.id],
    });

    // 2. 학생-학부모 연결 링크(ParentStudentLink) 저장
    const currentLinks = StorageService.getParentStudentLinks();
    const nextLinks = currentLinks.filter(
      (l) => !(l.parentId === savedParent.id && l.studentId === selectedStudent.id)
    );
    nextLinks.push({
      id: `link_${Date.now()}`,
      parentId: savedParent.id,
      studentId: selectedStudent.id,
      relationship: formData.relationship,
      isPrimary: formData.isPrimary,
      createdAt: new Date().toISOString(),
    });
    StorageService.saveParentStudentLinks(nextLinks);

    // 3. 주 보호자이거나 기존 원생 보호자 정보가 없으면 원생 정보도 동기화
    if (formData.isPrimary || !selectedStudent.parentName) {
      StorageService.saveStudent({
        ...selectedStudent,
        parentName: savedParent.name,
        parentPhone: savedParent.phone,
      });
    }

    showToast(`${contactLabel}이(가) 등록되고 ${customerLabel}와(과) 연결되었습니다.`, 'success');
    setIsAddModalOpen(false);
    triggerRefresh();
  };

  const addContactButton = (
    <button
      type="button"
      onClick={() => {
        setFormData({
          name: '',
          phone: '',
          email: '',
          studentId: activeStudents[0]?.id || '',
          relationship: 'mother',
          isPrimary: true,
          notes: '',
        });
        setIsAddModalOpen(true);
      }}
      className="min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer shrink-0"
    >
      <UserPlus className="w-4 h-4" />
      <span>{contactLabel} 등록</span>
    </button>
  );

  return (
    <div className={embedded ? 'max-w-6xl mx-auto w-full space-y-4 pb-2' : 'max-w-6xl mx-auto w-full space-y-4 pb-4'}>
      {!embedded ? (
        <PageHeader
          icon={<UserSquare2 className="w-6 h-6" />}
          title={contactManagement}
          description={`${contactLabel} 계정을 관리하고 자녀와의 연결 관계를 설정합니다.`}
          actions={addContactButton}
        />
      ) : (
        <div className="flex justify-end">{addContactButton}</div>
      )}

      <FilterBar>
        <SearchField
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder={`${contactLabel} 이름, 연락처, ${customerLabel} 이름 검색...`}
          className="flex-1 min-w-[200px]"
        />
      </FilterBar>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredParents.map((parent) => {
          const parentStudents = parent.studentIds
            .map((id) => students.find((s) => s.id === id))
            .filter(Boolean);

          return (
            <div
              key={parent.id}
              className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs hover:border-slate-200 transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-800 flex items-center justify-center font-bold text-sm">
                    {parent.name.slice(0, 1) || '학'}
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{parent.name}</h4>
                    <p className="font-mono text-xs text-slate-800 font-semibold mt-0.5">
                      {formatPhone(parent.phone)}
                    </p>
                  </div>
                </div>
                <a
                  href={`tel:${parent.phone}`}
                  className="lg:hidden p-2 rounded-xl bg-slate-100 hover:bg-emerald-50 text-slate-600"
                >
                  <Phone className="w-4 h-4" />
                </a>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                <p className="text-[11px] font-bold text-slate-400 uppercase">자녀 ({parentStudents.length}명)</p>
                {parentStudents.map((st) => {
                  const relLabel = getChildRelationship(parent.id, st!.id);
                  return (
                    <button
                      key={st!.id}
                      onClick={() => handleStudentClick(st!.id)}
                      className="w-full p-2 rounded-xl bg-slate-50 hover:bg-slate-50 flex items-center justify-between text-xs"
                    >
                      <span className="font-bold flex items-center gap-1.5">
                        {st!.name}
                        {relLabel && (
                          <span className="text-[10px] font-bold text-slate-400">({relLabel})</span>
                        )}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold border ${getLevelColor(st!.level)}`}>
                        {st!.level}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {filteredParents.length === 0 && (
        <EmptyState
          icon={<Users className="w-10 h-10" />}
          title={searchQuery.trim() ? "검색 결과가 없습니다" : `등록된 ${contactLabel}가 없습니다`}
          description={searchQuery.trim()
            ? "다른 이름이나 연락처로 검색해보세요. 또는 검색어를 지우고 전체 목록을 확인하세요."
            : `${customerLabel} 등록 시 ${contactLabel} 정보가 자동으로 생성됩니다. 상단의 [+ ${contactLabel} 등록] 버튼으로 신규 ${contactLabel}를 등록해보세요.`}
          action={
            searchQuery.trim() && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2.5 min-h-[44px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-bold rounded-xl transition-all"
              >
                검색 초기화
              </button>
            )
          }
        />
      )}

      {/* 신규 학부모 등록 모달 */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={`신규 ${contactLabel} 등록`}
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 text-xs sm:text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-xl min-h-[44px] cursor-pointer"
            >
              취소
            </button>
            <button
              type="submit"
              form="add-parent-form"
              className="px-5 py-2 text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl min-h-[44px] shadow-sm cursor-pointer"
            >
              저장 완료
            </button>
          </div>
        }
      >
        <form id="add-parent-form" onSubmit={handleSaveParent} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {contactLabel} 성함 *
              </label>
              <input
                type="text"
                required
                placeholder="예: 김영희"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl min-h-[44px] focus:ring-2 focus:ring-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                연락처 *
              </label>
              <input
                type="tel"
                required
                placeholder="010-0000-0000"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl min-h-[44px] focus:ring-2 focus:ring-slate-900 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                연결할 {customerLabel} (자녀) *
              </label>
              <Select
                required
                value={formData.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                className="bg-white font-bold"
              >
                <option value="">{customerLabel} 선택</option>
                {activeStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.studentNumber || s.phone || '재원'})
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                관계 *
              </label>
              <Select
                value={formData.relationship}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    relationship: e.target.value as GuardianRelationship,
                  })
                }
                className="bg-white font-semibold"
              >
                <option value="mother">어머니</option>
                <option value="father">아버지</option>
                <option value="other">조모 / 조부 / 기타 보호자</option>
              </Select>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.isPrimary}
                onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
                className="mt-0.5 w-4 h-4 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
              />
              <span>
                <span className="block text-xs font-bold text-slate-800">
                  기본 연락처(주 보호자)로 지정
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                  선택 시 {customerLabel} 명부의 대표 보호자 정보(이름, 연락처)가 자동으로 동기화됩니다.
                </span>
              </span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              이메일 (선택)
            </label>
            <input
              type="email"
              placeholder="예: parent@example.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl min-h-[44px] focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              메모 (선택)
            </label>
            <input
              type="text"
              placeholder="특이사항이나 통화 가능 시간 등"
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl min-h-[44px] focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
};
