import type { ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { appBrand } from '@/core/brand';
import { LegalLinks } from '@/core/legal';
import type { AuthMode } from '../hooks/useAuthForm';

interface AuthLayoutProps {
  mode: AuthMode;
  children: ReactNode;
}

export function AuthLayout({ mode, children }: AuthLayoutProps) {
  const subtitle =
    mode === 'login'
      ? appBrand.tagline
      : mode === 'signup'
        ? 'MOA 계정을 만들고, 사업장 개설·초대·연결로 시작하세요'
        : '가입하신 이메일로 비밀번호 재설정 링크를 보내드립니다';

  return (
    <main
      className="min-h-screen bg-slate-50/70 flex justify-center items-center p-4 py-10"
      data-testid="auth-page"
    >
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-600 rounded-2xl text-white shadow-sm mb-3.5">
            <Layers className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">모아</h1>
          <p className="text-sm text-slate-600 mt-1.5">{subtitle}</p>
          <p className="text-xs text-slate-400 mt-1">{appBrand.description}</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 p-6 sm:p-8">
          {children}
        </div>

        <p className="text-center text-xs text-slate-500">
          역할은 사업장 멤버십에서 결정되며, 소속 사업장 데이터만 접근할 수 있습니다.
        </p>
        <div>
          <LegalLinks />
        </div>
      </div>
    </main>
  );
}
