const CHOSUNG = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const CHOSUNG_LIST = [...CHOSUNG];

/** 한글 문자열에서 초성 추출 (검색 매칭용) */
export function extractChosung(text: string): string {
  let result = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = Math.floor((code - 0xac00) / 588);
      result += CHOSUNG_LIST[idx] ?? ch;
    } else if (CHOSUNG.includes(ch)) {
      result += ch;
    }
  }
  return result;
}

export function isChosungQuery(query: string): boolean {
  const compact = query.replace(/\s/g, '');
  return compact.length > 0 && [...compact].every((char) => CHOSUNG.includes(char));
}

export function customerNameFilter(query: string): { column: 'chosung' | 'name'; value: string } {
  const compact = query.trim();
  if (isChosungQuery(compact)) {
    return { column: 'chosung', value: `${compact}%` };
  }
  return { column: 'name', value: `%${compact}%` };
}
