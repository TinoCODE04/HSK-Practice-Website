import { normalizeSearch } from "./progress-core";

/** First Latin letter of the canonical pinyin, independent of tone marks. */
export function pinyinInitial(pinyin: string): string {
  return normalizeSearch(pinyin).match(/[a-z]/)?.[0].toUpperCase() ?? "";
}
