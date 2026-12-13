import type { FC } from 'react';
import {
  PassManagementView as CapabilityPassManagementView,
  type PassManagementConfig,
  type PassManagementViewProps,
} from '@/capabilities/billing/ui/PassManagementView';
import { pilatesPassConfig } from '../../config/passConfig';

export const PassManagementView: FC<PassManagementViewProps> = ({ config, ...props }) => (
  <div className="max-w-6xl mx-auto w-full">
    <CapabilityPassManagementView config={{ ...pilatesPassConfig, ...config }} {...props} />
  </div>
);

export type { PassManagementConfig };
