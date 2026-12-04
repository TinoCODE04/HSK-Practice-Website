/** Keep source homograph IDs intact while separating their printed marker. */
export function headword(word: string) {
  const match = word.match(/^(.+[\u3400-\u9fff]|[\u3400-\u9fff])([1-9])$/u);
  return { text: match?.[1] ?? word, marker: match?.[2] ?? "" };
}
