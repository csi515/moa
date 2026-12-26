import type { Dispatch, FC, SetStateAction } from 'react';
import { FormField, FormModal, FORM_CONTROL_CLASS } from '@/shared/components/ui';

export interface BankInfoState {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

interface BillingBankAccountModalProps {
  isOpen: boolean;
  description: string;
  dirty: boolean;
  isSubmitting: boolean;
  draftBankInfo: BankInfoState;
  onChange: Dispatch<SetStateAction<BankInfoState>>;
  onClose: () => void;
  onSubmit: () => void;
}

export const BillingBankAccountModal: FC<BillingBankAccountModalProps> = ({
  isOpen,
  description,
  dirty,
  isSubmitting,
  draftBankInfo,
  onChange,
  onClose,
  onSubmit,
}) => {
  return (
    <FormModal
      isOpen={isOpen}
      onClose={onClose}
      title="수납용 계좌번호 수정"
      description={description}
      maxWidth="lg"
      dirty={dirty}
      isSubmitting={isSubmitting}
      submitLabel="저장"
      onSubmit={onSubmit}
    >
      <div className="p-4 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <FormField label="은행명">
              <input
                type="text"
                placeholder="예: 국민은행"
                value={draftBankInfo.bankName}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, bankName: e.target.value }))
                }
                className={`${FORM_CONTROL_CLASS} h-11`}
              />
            </FormField>
          </div>
          <div className="sm:col-span-5">
            <FormField label="계좌번호">
              <input
                type="text"
                placeholder="계좌번호 (- 포함)"
                value={draftBankInfo.accountNumber}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, accountNumber: e.target.value }))
                }
                className={`${FORM_CONTROL_CLASS} h-11 font-mono`}
              />
            </FormField>
          </div>
          <div className="sm:col-span-3">
            <FormField label="예금주 (선택)">
              <input
                type="text"
                placeholder="예금주"
                value={draftBankInfo.accountHolder}
                onChange={(e) =>
                  onChange((prev) => ({ ...prev, accountHolder: e.target.value }))
                }
                className={`${FORM_CONTROL_CLASS} h-11`}
              />
            </FormField>
          </div>
        </div>
      </div>
    </FormModal>
  );
};
