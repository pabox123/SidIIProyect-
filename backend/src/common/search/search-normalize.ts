export const MAX_QUERY_LENGTH = 100;
export const MAX_QUERY_WORDS = 5;

const DIACRITICS_REGEX = /\p{M}/gu;
const NON_ALNUM_REGEX = /[^a-z0-9]+/g;
const MULTI_SPACE_REGEX = /\s+/g;
const REGEX_SPECIAL_CHARS = /[.*+?^${}()|[\]\\]/g;

export function normalize(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(DIACRITICS_REGEX, '')
    .trim()
    .replace(MULTI_SPACE_REGEX, ' ');
}

export function tokenize(text: string): string[] {
  const normalized = normalize(text);
  if (!normalized) return [];
  const tokens = normalized.split(NON_ALNUM_REGEX).filter(Boolean);
  return [...new Set(tokens)];
}

export function buildTitleSearch(title: string): string {
  return normalize(title);
}

export function buildTitleTokens(title: string): string[] {
  return tokenize(title);
}

function escapeRegex(text: string): string {
  return text.replace(REGEX_SPECIAL_CHARS, '\\$&');
}

export function buildPrefixFilter(query: string): Record<string, unknown> {
  const trimmed = query?.trim();
  if (!trimmed) return {};

  const limited = trimmed.slice(0, MAX_QUERY_LENGTH);
  const words = tokenize(limited).slice(0, MAX_QUERY_WORDS);

  if (words.length === 0) return {};

  const conditions = words.map((word) => ({
    titleTokens: { $regex: '^' + escapeRegex(word) },
  }));

  return { $and: conditions };
}