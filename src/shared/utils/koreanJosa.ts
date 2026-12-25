export type JosaPair = '으로/로' | '을/를' | '이/가' | '은/는' | '과/와' | '의' | '에';

function hasBatchim(word: string): { batchim: boolean; isRieul: boolean } {
  const trimmed = (word || '').trim();
  if (!trimmed) return { batchim: false, isRieul: false };
  const lastChar = trimmed[trimmed.length - 1];
  const code = lastChar.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) {
    return { batchim: false, isRieul: false };
  }
  const jong = (code - 0xac00) % 28;
  return { batchim: jong !== 0, isRieul: jong === 8 };
}

export function josaOnly(word: string, pair: JosaPair): string {
  if (pair === '의') return '의';
  if (pair === '에') return '에';
  const { batchim, isRieul } = hasBatchim(word);
  switch (pair) {
    case '으로/로':
      return batchim && !isRieul ? '으로' : '로';
    case '을/를':
      return batchim ? '을' : '를';
    case '이/가':
      return batchim ? '이' : '가';
    case '은/는':
      return batchim ? '은' : '는';
    case '과/와':
      return batchim ? '과' : '와';
  }
}

export function withJosa(word: string, pair: JosaPair): string {
  const trimmed = (word || '').trim();
  if (!trimmed) return '';
  return `${trimmed}${josaOnly(trimmed, pair)}`;
}
