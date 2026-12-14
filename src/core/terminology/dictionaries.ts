/**
 * Industry Terminology Dictionaries & Resolver.
 *
 * 레이어 규칙:
 * - core 계층이므로 industry/capability 모듈을 직접 import하지 않습니다.
 * - @/types barrel을 import하지 않습니다.
 */

import { getIndustryDefinition } from '../industry/catalog';
import { normalizeIndustryType, type IndustryType } from '../industry/types';
import type { TerminologyDictionary } from './types';
import {
  ACADEMY_TERMINOLOGY_DICTIONARY,
  DEFAULT_EN_TERMINOLOGY_DICTIONARY,
  DEFAULT_TERMINOLOGY_DICTIONARY,
  GENERIC_BUSINESS_TERMINOLOGY_DICTIONARY,
} from './baseDictionaries';
import { CATEGORY_DICTIONARIES } from './categoryDictionaries';
import { INDUSTRY_DICTIONARIES } from './industryDictionaries';

export {
  ACADEMY_TERMINOLOGY_DICTIONARY,
  DEFAULT_EN_TERMINOLOGY_DICTIONARY,
  DEFAULT_TERMINOLOGY_DICTIONARY,
  GENERIC_BUSINESS_TERMINOLOGY_DICTIONARY,
  CATEGORY_DICTIONARIES,
  INDUSTRY_DICTIONARIES,
};

/**
 * 업종 ID(또는 alias)에 기반하여 최적의 용어 사전을 반환합니다.
 *
 * 해결 순서:
 * 1. industry 값이 없으면 DEFAULT_TERMINOLOGY_DICTIONARY
 * 2. 원시 문자열(rawKey) 또는 정규화된 업종 전용 사전 매칭
 * 3. 카탈로그 정의의 category에 매핑된 사전 (education, fitness, beauty, wellness, childcare, studio, automotive 등)
 * 4. 교육/학원 관련 업종이면 DEFAULT_TERMINOLOGY_DICTIONARY (학원/원장/학생/수강료)
 * 5. 그 외 일반 업종은 GENERIC_BUSINESS_TERMINOLOGY_DICTIONARY (사업장/대표/고객/이용료)
 */
export function getTerminologyDictionary(
  industry: IndustryType | string | null | undefined,
  locale: 'ko' | 'en' = 'ko'
): TerminologyDictionary {
  if (locale === 'en') {
    return DEFAULT_EN_TERMINOLOGY_DICTIONARY;
  }

  if (!industry) {
    return DEFAULT_TERMINOLOGY_DICTIONARY;
  }

  const rawKey = String(industry).trim();
  if (INDUSTRY_DICTIONARIES[rawKey]) {
    return INDUSTRY_DICTIONARIES[rawKey];
  }

  const normalized = normalizeIndustryType(industry);
  if (normalized && INDUSTRY_DICTIONARIES[normalized]) {
    return INDUSTRY_DICTIONARIES[normalized];
  }

  // 카탈로그 정의의 category 매핑 사전
  const lookupKey = normalized ?? rawKey;
  const definition = getIndustryDefinition(lookupKey);
  const cat = definition?.category;
  if (cat && CATEGORY_DICTIONARIES[cat]) {
    return CATEGORY_DICTIONARIES[cat];
  }
  if (cat === 'childcare' && CATEGORY_DICTIONARIES.daycare) {
    return CATEGORY_DICTIONARIES.daycare;
  }

  // 교육 카테고리면 ACADEMY_TERMINOLOGY_DICTIONARY.
  // (piano·academy는 카탈로그 category가 education이라 위 카테고리 사전에서 이미 처리된다 — id 비교 불필요)
  if (cat === 'education') {
    return ACADEMY_TERMINOLOGY_DICTIONARY;
  }

  // 피아노/학원 외 일반 업종의 경우 학원 전용 용어 노출을 방지하는 중립 사전 반환
  return GENERIC_BUSINESS_TERMINOLOGY_DICTIONARY;
}


