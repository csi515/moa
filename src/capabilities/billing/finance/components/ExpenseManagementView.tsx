import React from 'react';
import { LedgerBookView } from './LedgerBookView';

export const ExpenseManagementView: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  return (
    <div className="max-w-6xl mx-auto w-full">
      <LedgerBookView embedded={embedded} initialKind="expense" />
    </div>
  );
};
