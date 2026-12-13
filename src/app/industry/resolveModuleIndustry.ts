/**
 * industry_type(카탈로그 id · 프리셋 id) → 전용 모듈 id 해석.
 * apparel/convenience 등 파생 프리셋은 retail 모듈을 공유한다.
 */
import {
  hasIndustryModule,
  parseIndustryType,
  type ModuleIndustryId,
} from '@/core/industry/types';
import {
  SHARED_MODULE_BY_INDUSTRY,
  resolveSharedModuleId,
} from '@/core/industry/sharedModuleBindings';

/** @deprecated Core SHARED_MODULE_BY_INDUSTRY 사용 */
export const PRESET_MODULE_BINDINGS = SHARED_MODULE_BY_INDUSTRY;

export function resolveModuleIndustryId(
  industryType?: string | null
): ModuleIndustryId | null {
  const raw = industryType?.trim() ?? '';
  if (!raw) {
    return null; // 빈 값·미로드는 piano로 위장하지 않는다 (core/industry/resolveIndustry.ts)
  }

  const shared = resolveSharedModuleId(raw);
  if (shared && hasIndustryModule(shared)) {
    return shared as ModuleIndustryId;
  }

  const parsed = parseIndustryType(raw);
  if (parsed && hasIndustryModule(parsed)) {
    return parsed as ModuleIndustryId;
  }
  return null;
}

export function shouldUseModuleChrome(
  industryType: string | null | undefined,
  pathname: string
): boolean {
  const onWorkspace =
    pathname === '/' ||
    pathname === '' ||
    pathname.startsWith('/workspace');
  if (!onWorkspace) return false;
  return Boolean(resolveModuleIndustryId(industryType));
}
