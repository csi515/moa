import React from 'react';
import { LedgerBookView } from './LedgerBookView';

export const IncomeManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  return (
    <div className="max-w-6xl mx-auto w-full">
      <LedgerBookView embedded={embedded} initialKind="income" />
    </div>
  );
};
