import type { SearchResultItem } from './omniSearchService';

let registeredMenus: SearchResultItem[] = [];

/**
 * 현재 워크스페이스(업종/권한별) 메뉴 항목을 통합 검색에 등록한다.
 */
export function registerOmniSearchMenus(items: SearchResultItem[]): () => void {
  registeredMenus = items;
  return () => {
    if (registeredMenus === items) {
      registeredMenus = [];
    }
  };
}

export function getOmniSearchMenus(): SearchResultItem[] {
  return registeredMenus;
}

export function searchOmniMenus(query: string): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return registeredMenus.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q),
  );
}
