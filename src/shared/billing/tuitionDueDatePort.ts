type SyncStudentInvoiceDueDateFn = (studentId: string, paymentDay: number) => void;

let syncHandler: SyncStudentInvoiceDueDateFn | null = null;

export function registerStudentInvoiceDueDateSync(fn: SyncStudentInvoiceDueDateFn): void {
  syncHandler = fn;
}

export function syncStudentUnpaidInvoiceDueDate(studentId: string, paymentDay: number): void {
  syncHandler?.(studentId, paymentDay);
}
