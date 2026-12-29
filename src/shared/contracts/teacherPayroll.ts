export type TeacherPayType = 'hourly' | 'attendance' | 'work_hours' | 'monthly' | 'none';

export function payTypeUsesUnitRate(payType: TeacherPayType): boolean {
  return payType === 'hourly' || payType === 'attendance' || payType === 'work_hours';
}

export function payTypeLabel(payType: TeacherPayType): string {
  switch (payType) {
    case 'hourly':
      return '수업 실적';
    case 'attendance':
      return '출근 횟수';
    case 'work_hours':
      return '근무 시간';
    case 'monthly':
      return '월급';
    default:
      return '미설정';
  }
}

export function payTypeRateUnitLabel(payType: TeacherPayType): string {
  switch (payType) {
    case 'hourly':
      return '원 / 회';
    case 'attendance':
      return '원 / 출근';
    case 'work_hours':
      return '원 / 시간';
    case 'monthly':
      return '원 / 월';
    default:
      return '원';
  }
}
