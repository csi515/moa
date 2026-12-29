export type SandboxRole = 'owner' | 'admin' | 'staff';

export interface SandboxRoleOption {
  role: SandboxRole;
  label: string;
  badgeColor: string;
}

export interface SandboxIndustryOption {
  code: string;
  name: string;
  customerTerm: string;
}

export interface DevToolsSandboxState {
  isOpen: boolean;
  isOfflineSimulated: boolean;
  isThrottlingEnabled: boolean;
  activeRole: SandboxRole;
  activeIndustry: string;
}
