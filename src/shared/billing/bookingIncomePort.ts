export interface BookingDepositIncomeInput {
  sourceType: 'booking';
  paymentId: string;
  date: string;
  amount: number;
  paymentMethod: 'transfer';
  description: string;
  payer: string;
  memo: string;
}

export interface BookingDepositIncomeRecord {
  amount: number;
}

export interface BookingDepositIncomePort {
  findExisting: (sourceType: 'booking', paymentId: string) => BookingDepositIncomeRecord | null;
  upsert: (input: BookingDepositIncomeInput) => BookingDepositIncomeRecord | null;
}

let bookingDepositIncomePort: BookingDepositIncomePort | null = null;

export function registerBookingDepositIncomePort(port: BookingDepositIncomePort): void {
  bookingDepositIncomePort = port;
}

export function getBookingDepositIncomePort(): BookingDepositIncomePort | null {
  return bookingDepositIncomePort;
}
