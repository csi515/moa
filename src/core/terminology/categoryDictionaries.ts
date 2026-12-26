import type { TerminologyDictionary } from './types';
import { EDUCATION_CARE_DICTIONARIES } from './categories/educationCare';
import { WELLNESS_BEAUTY_DICTIONARIES } from './categories/wellnessBeauty';
import { COMMERCE_SERVICE_DICTIONARIES } from './categories/commerceService';

export const CATEGORY_DICTIONARIES: Record<string, TerminologyDictionary> = {
  ...EDUCATION_CARE_DICTIONARIES,
  ...WELLNESS_BEAUTY_DICTIONARIES,
  ...COMMERCE_SERVICE_DICTIONARIES,
};
