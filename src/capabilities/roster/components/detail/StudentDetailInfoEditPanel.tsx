import React, { useEffect, useMemo, useRef, useState } from 'react';
import { todayIsoLocal } from '@/shared/utils/localDate';
import { syncStudentUnpaidInvoiceDueDate } from '@/shared/billing/tuitionDueDatePort';
import { usePermissions } from '@/core/auth/usePermissions';
import { useOptionalOrganization } from '@/core/organizations/OrganizationProvider';
import { useModuleLabels } from '@/core/labels';
import { getPlaceLabel } from '@/core/industry/industryUi';
import { getStudentLevelOptions } from '@/core/students/levelOptions';
import { updateStudentWithParent, type GuardianRegistrationInput } from '@/core/students';
import { getGuardiansForStudent, searchParents } from '@/core/parent/guardianHelpers';
import { rosterStorage } from '@/capabilities/roster/infrastructure/rosterStorage';
import { getRosterConfigForIndustry } from '../../config/rosterSchemaConfig';
import {
  createPickupAddress,
  normalizePickupAddresses,
  sanitizePickupAddressesForSave,
} from '@/shared/transport/pickupAddressHelpers';
import { isSupabaseConfigured } from '@/lib/supabase';
import type { Parent, Student } from '@/types/customer';
import {
  extractCustomFieldValues,
  getCustomFieldsForIndustry,
  mergeCustomFieldValues,
  validateCustomFields,
  type CustomFieldDefinition,
} from '@/core/customer/customFields';
import { resolveCustomFieldDefinitions } from '@/core/fields/fieldDefinitionService';
import { CustomFieldsForm } from '@/core/customer/components/CustomFieldsForm';
import { Input } from '@/shared/components/ui';
import { showToast } from '@/shared/feedback/uiFeedback';
import { SlidersHorizontal, StickyNote } from 'lucide-react';
import { StudentBasicInfoSection } from '../form/StudentBasicInfoSection';
import { GuardianSection } from '../form/GuardianSection';
import { StudentAdvancedSection } from '../form/StudentAdvancedSection';
import { StudentPickupSection } from '../form/StudentPickupSection';
import {
  extractWishlistFromStudent,
  mergeWishlistIntoMetadata,
} from '../../helpers/studentWishlistHelpers';
import {
  combineStudentNotes,
  newGuardianEntry,
  type GuardianFormEntry,
  type StudentFormData,
} from '../form/studentFormTypes';
import {
  firstErrorField,
  focusStudentFormField,
  studentFormSnapshot,
  validateStudentForm,
  type StudentFormErrors,
} from '../form/studentFormValidation';
import { rosterNotesPlaceholder } from '../form/rosterFormCopy';

interface StudentDetailInfoEditPanelProps {
  student: Student;
  formId: string;
  onSubmittingChange: (submitting: boolean) => void;
  onDirtyChange: (dirty: boolean) => void;
  onSaved: () => void;
}

export const StudentDetailInfoEditPanel: React.FC<StudentDetailInfoEditPanelProps> = ({
  student,
  formId,
  onSubmittingChange,
  onDirtyChange,
  onSaved,
}) => {
  const { industry } = usePermissions();
  const labels = useModuleLabels();
  const customerLabel = labels.customer.singular;
  const contactLabel = labels.contact.singular;
  const placeLabel = getPlaceLabel(industry);
  const serviceLabel = labels.service.singular;
  const org = useOptionalOrganization();
  const organizationId = org?.currentOrganization?.id || 'local-org';
  const formRef = useRef<HTMLFormElement>(null);

  const teachers = useMemo(() => rosterStorage.getTeachers(), []);
  const classes = useMemo(() => rosterStorage.getClasses(), []);
  const allStudents = useMemo(() => rosterStorage.getStudents(), []);
  const defaultLevel = useMemo(() => getStudentLevelOptions(industry)[0], [industry]);
  const [customFieldsDef, setCustomFieldsDef] = useState<readonly CustomFieldDefinition[]>(() =>
    getCustomFieldsForIndustry(industry)
  );
  const rosterConfig = useMemo(
    () =>
      getRosterConfigForIndustry(industry, {
        customerLabel,
        staffLabel: labels.staff.singular,
        serviceLabel,
        placeLabel,
        customFields: customFieldsDef,
      }),
    [industry, customerLabel, labels.staff.singular, serviceLabel, placeLabel, customFieldsDef]
  );
  const showPickupFields = rosterConfig.showPickupFields;
  const showSchoolFields = rosterConfig.showSchoolFields;
  const canInviteParent = isSupabaseConfigured() && organizationId !== 'local-org';

  useEffect(() => {
    let cancelled = false;
    const orgId = organizationId === 'local-org' ? null : organizationId;
    void resolveCustomFieldDefinitions(orgId, industry, 'customer').then((fields) => {
      if (!cancelled) setCustomFieldsDef(fields);
    });
    return () => {
      cancelled = true;
    };
  }, [organizationId, industry]);

  const initialData = useMemo(() => {
    const linked = getGuardiansForStudent(student.id);
    const nextForm: StudentFormData = {
      name: student.name || '',
      gender: student.gender || '',
      birthDate: student.birthDate || '',
      phone: student.phone || '',
      school: student.school || '',
      grade: student.grade || '',
      joinDate: student.joinDate || todayIsoLocal(),
      leaveDate: student.leaveDate || '',
      status: student.status || 'active',
      teacherId: student.teacherId || teachers[0]?.id || '',
      classIds: student.classIds || [],
      level: student.level || defaultLevel,
      currentTextbookId: student.currentTextbookId ?? null,
      billingMode: student.billingMode === 'session_pass' ? 'session_pass' : 'monthly',
      tuitionFee: student.tuitionFee || 180000,
      paymentDay: student.paymentDay || 10,
      specialNotes: combineStudentNotes(student.specialNotes, student.memo),
      memo: '',
      address: student.address || '',
      usesShuttleService: student.usesShuttleService ?? false,
      pickupAddresses:
        student.pickupAddresses && student.pickupAddresses.length > 0
          ? normalizePickupAddresses(student.pickupAddresses)
          : [createPickupAddress({ isDefault: true })],
      checkInPin: '',
      autoGeneratePin: false,
      preferredGenres: extractWishlistFromStudent(student).genres,
      wishlistSongs: extractWishlistFromStudent(student).songs.join(', '),
    };
    const nextGuardians: GuardianFormEntry[] =
      linked.length > 0
        ? linked.map((g) => ({
            key: crypto.randomUUID(),
            mode: 'existing' as const,
            existingParentId: g.parentId,
            parentSearch: g.parentName,
            name: g.parentName,
            phone: g.parentPhone,
            email: g.parentEmail || '',
            relationship: g.relationship,
            isPrimary: g.isPrimary,
            invite: false,
          }))
        : [newGuardianEntry(true)];
    const nextCustomFields = extractCustomFieldValues(student.metadata, customFieldsDef);
    const adultSelf = linked.length === 0 && Boolean(student.phone);
    return { nextForm, nextGuardians, nextCustomFields, adultSelf };
  }, [student, teachers, defaultLevel, customFieldsDef]);

  const [formData, setFormData] = useState<StudentFormData>(initialData.nextForm);
  const [guardians, setGuardians] = useState<GuardianFormEntry[]>(initialData.nextGuardians);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>(
    initialData.nextCustomFields
  );
  const [isAdultSelf, setIsAdultSelf] = useState(initialData.adultSelf);
  const [activeSearchIdx, setActiveSearchIdx] = useState<number | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<StudentFormErrors>({});

  const baseline = useMemo(
    () =>
      studentFormSnapshot(
        initialData.nextForm,
        initialData.nextGuardians,
        initialData.adultSelf
      ) + JSON.stringify(initialData.nextCustomFields),
    [initialData]
  );

  const isDirty = useMemo(
    () =>
      studentFormSnapshot(formData, guardians, isAdultSelf) + JSON.stringify(customFieldValues) !==
      baseline,
    [formData, guardians, isAdultSelf, customFieldValues, baseline]
  );

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const searchResults = useMemo(() => {
    if (activeSearchIdx === null) return [];
    const entry = guardians[activeSearchIdx];
    if (!entry || entry.mode !== 'existing') return [];
    return searchParents(entry.parentSearch);
  }, [activeSearchIdx, guardians]);

  const updateFormData = (patch: Partial<StudentFormData>) => {
    setFormData((prev) => ({ ...prev, ...patch }));
    if (patch.name !== undefined && fieldErrors.name) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next.name;
        return next;
      });
    }
  };

  const updateGuardian = (idx: number, patch: Partial<GuardianFormEntry>) => {
    setGuardians((prev) => prev.map((g, i) => (i === idx ? { ...g, ...patch } : g)));
  };

  const setPrimaryGuardian = (idx: number) => {
    setGuardians((prev) => prev.map((g, i) => ({ ...g, isPrimary: i === idx })));
  };

  const removeGuardian = (idx: number) => {
    setGuardians((prev) => {
      const filtered = prev.filter((_, i) => i !== idx);
      if (filtered.length > 0 && !filtered.some((g) => g.isPrimary)) {
        filtered[0] = { ...filtered[0], isPrimary: true };
      }
      return filtered;
    });
  };

  const selectExistingParent = (idx: number, parent: Parent) => {
    updateGuardian(idx, {
      mode: 'existing',
      existingParentId: parent.id,
      parentSearch: parent.name,
      name: parent.name,
      phone: parent.phone,
      email: parent.email || '',
    });
    setActiveSearchIdx(null);
  };

  const updateCustomField = (key: string, value: any) => {
    setCustomFieldValues((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateStudentForm({
      formData,
      guardians,
      isAdultSelf,
      showPickupFields,
      customerLabel,
      contactLabel,
    });
    const customErrors = validateCustomFields(customFieldValues, customFieldsDef);
    const combinedErrors = { ...errors, ...customErrors };

    if (Object.keys(combinedErrors).length > 0) {
      setFieldErrors(combinedErrors);
      const first = firstErrorField(errors);
      if (first) {
        requestAnimationFrame(() => focusStudentFormField(first, formRef.current));
      }
      return;
    }

    setFieldErrors({});
    onSubmittingChange(true);
    try {
      const targetTeacher = teachers.find((t) => t.id === formData.teacherId);
      const guardianInputs: GuardianRegistrationInput[] = isAdultSelf
        ? []
        : guardians.map((g) =>
            g.mode === 'existing' && g.existingParentId
              ? {
                  mode: 'existing' as const,
                  existingParentId: g.existingParentId,
                  relationship: g.relationship,
                  isPrimary: g.isPrimary,
                  invite: Boolean(g.invite && g.email.trim() && canInviteParent),
                  email: g.email.trim() || undefined,
                }
              : {
                  mode: 'new' as const,
                  name: g.name.trim(),
                  phone: g.phone.trim(),
                  email: g.email.trim() || undefined,
                  relationship: g.relationship,
                  isPrimary: g.isPrimary,
                  invite: Boolean(g.invite && g.email.trim() && canInviteParent),
                }
          );

      const payload = {
        id: student.id,
        studentNumber: student.studentNumber,
        name: formData.name.trim(),
        gender: formData.gender === 'M' || formData.gender === 'F' ? formData.gender : ('' as Student['gender']),
        birthDate: formData.birthDate || '',
        phone: formData.phone.trim() || undefined,
        school: formData.school.trim(),
        grade: formData.grade.trim(),
        emergencyContact: undefined,
        address: formData.address.trim() || undefined,
        usesShuttleService: showPickupFields ? formData.usesShuttleService : undefined,
        pickupAddresses: showPickupFields
          ? sanitizePickupAddressesForSave(formData.pickupAddresses, formData.usesShuttleService)
          : undefined,
        joinDate: formData.joinDate,
        leaveDate: formData.leaveDate || undefined,
        status: formData.status,
        teacherId: formData.teacherId,
        teacherName: targetTeacher?.name || student.teacherName || '미지정',
        classIds: formData.classIds,
        level: formData.level,
        currentTextbookId: formData.currentTextbookId ?? null,
        billingMode: formData.billingMode,
        tuitionFee: Number(formData.tuitionFee) || 0,
        paymentDay: Number(formData.paymentDay) || 10,
        specialNotes: formData.specialNotes.trim() || undefined,
        memo: undefined,
        metadata: mergeWishlistIntoMetadata(
          mergeCustomFieldValues(student.metadata, customFieldValues),
          formData.preferredGenres || [],
          formData.wishlistSongs || ''
        ),
      };

      const wasMonthly = student.billingMode !== 'session_pass';
      const { student: saved } = await updateStudentWithParent(payload, {
        guardians: guardianInputs,
        organizationId,
      });
      if (payload.paymentDay !== student.paymentDay) {
        syncStudentUnpaidInvoiceDueDate(student.id, payload.paymentDay);
      }
      showToast(`${saved.name} ${customerLabel} 정보가 수정되었습니다.`, 'success');
      if (wasMonthly && payload.billingMode === 'session_pass') {
        showToast(
          '회차권으로 전환되었습니다. 이번 달 미수납 월회비 청구서가 있다면 수납 화면에서 정리해 주세요.',
          'info'
        );
      }
      onSaved();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.';
      showToast(msg, 'error');
    } finally {
      onSubmittingChange(false);
    }
  };

  return (
    <form id={formId} ref={formRef} onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {/* 좌측 카드: 기본 정보 + 보호자/연락처 */}
      <div className="space-y-4 bg-slate-50/70 rounded-2xl p-4 sm:p-5 border border-slate-200/80">
        <StudentBasicInfoSection
          formData={formData}
          onChange={updateFormData}
          nameError={fieldErrors.name}
          showSchoolFields={showSchoolFields}
          mode="all"
        />

        <div className="pt-2 border-t border-slate-200/80 space-y-3">
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 cursor-pointer hover:bg-slate-50 transition-colors">
            <input
              type="checkbox"
              className="w-4 h-4 rounded border-slate-300 text-slate-800 focus:ring-slate-900"
              checked={isAdultSelf}
              onChange={(e) => {
                setIsAdultSelf(e.target.checked);
                setFieldErrors((prev) => {
                  const next = { ...prev };
                  Object.keys(next).forEach((key) => {
                    if (key.startsWith('guardian') || key === 'guardians') delete next[key];
                  });
                  return next;
                });
              }}
            />
            <span className="flex-1 text-xs font-bold text-slate-800">
              성인 본인 직접 등록
              <span className="font-normal text-slate-500 text-[11px] ml-1.5">
                {contactLabel} 연결 없이 본인 번호 수신
              </span>
            </span>
          </label>

          {isAdultSelf ? (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2">
              <label className="block text-xs font-bold text-slate-900">
                {customerLabel} 본인 휴대폰 번호 <span className="text-rose-500">*</span>
              </label>
              <Input
                type="tel"
                inputMode="tel"
                value={formData.phone}
                onChange={(e) => updateFormData({ phone: e.target.value })}
                placeholder="010-0000-0000"
                autoComplete="tel"
                className="w-full text-sm min-h-[44px]"
              />
            </div>
          ) : (
            <GuardianSection
              isEdit={true}
              canInviteParent={canInviteParent}
              guardians={guardians}
              activeSearchIdx={activeSearchIdx}
              searchResults={searchResults}
              errors={fieldErrors}
              onAddGuardian={() => setGuardians((prev) => [...prev, newGuardianEntry()])}
              onUpdateGuardian={updateGuardian}
              onSetPrimary={setPrimaryGuardian}
              onRemoveGuardian={removeGuardian}
              onSelectExistingParent={selectExistingParent}
              onFocusSearch={setActiveSearchIdx}
            />
          )}
        </div>
      </div>

      {/* 우측 카드: 수업·수납 + 추가 정보 */}
      <div className="space-y-4">
        <StudentAdvancedSection
          formData={formData}
          teachers={teachers}
          classes={classes}
          students={allStudents}
          showAdvanced={showAdvanced}
          isEdit={true}
          onToggle={() => setShowAdvanced((v) => !v)}
          onChange={updateFormData}
          currentStudentId={student.id}
          fallbackTeacherName={student.teacherName}
        />

        {customFieldsDef.length > 0 && (
          <section className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-3">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-slate-800" /> {placeLabel} 맞춤 항목
            </h4>
            <CustomFieldsForm
              fields={customFieldsDef}
              values={customFieldValues}
              onChange={updateCustomField}
              errors={fieldErrors}
            />
          </section>
        )}

        <section className="p-4 bg-slate-50/70 border border-slate-200/80 rounded-2xl space-y-2">
          <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <StickyNote className="w-3.5 h-3.5 text-slate-500" /> 추가 메모
          </h4>
          <textarea
            rows={3}
            value={formData.specialNotes}
            onChange={(e) => updateFormData({ specialNotes: e.target.value, memo: '' })}
            placeholder={rosterNotesPlaceholder(contactLabel)}
            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-xl resize-none focus:ring-2 focus:ring-slate-900 focus:border-transparent focus:outline-none min-h-[84px] transition-all"
          />
        </section>

        {showPickupFields && (
          <StudentPickupSection
            address={formData.address}
            usesShuttleService={formData.usesShuttleService}
            pickupAddresses={formData.pickupAddresses}
            pickupError={fieldErrors.pickup}
            onAddressChange={(address) => updateFormData({ address })}
            onUsesShuttleChange={(usesShuttleService) => {
              const pickupAddresses =
                usesShuttleService && formData.pickupAddresses.length === 0
                  ? [createPickupAddress({ isDefault: true })]
                  : formData.pickupAddresses;
              updateFormData({ usesShuttleService, pickupAddresses });
            }}
            onPickupAddressesChange={(pickupAddresses) => updateFormData({ pickupAddresses })}
          />
        )}
      </div>
    </form>
  );
};
