import type { ReactNode } from 'react';
import type { StaffWorkWindow } from '@/core/staff/workWindow';
import type { Teacher } from '@/types/teacher';

export type StaffHoursFieldsProps = {
  teachers: Teacher[];
  windows: StaffWorkWindow[];
  onChange: (next: StaffWorkWindow[]) => void;
};

/** @deprecated Use StaffHoursFieldsProps */
export type AcademyStaffHoursFieldsProps = StaffHoursFieldsProps;

let staffHoursRender: ((props: StaffHoursFieldsProps) => ReactNode) | null = null;

export function registerStaffHoursFields(
  render: (props: StaffHoursFieldsProps) => ReactNode
): void {
  staffHoursRender = render;
}

export function renderStaffHoursFields(props: StaffHoursFieldsProps): ReactNode {
  return staffHoursRender?.(props) ?? null;
}

/** @deprecated Use registerStaffHoursFields */
export const registerAcademyStaffHoursFields = registerStaffHoursFields;

/** @deprecated Use renderStaffHoursFields */
export const renderAcademyStaffHoursFields = renderStaffHoursFields;

