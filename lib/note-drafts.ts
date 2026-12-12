// Keep an unsaved editor alive across client-side page changes. Public content
// and IndexedDB records are untouched until the normal save succeeds.
const drafts = new Map<string, string>();
const bases = new Map<string, string>();
function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!drafts.size) return;
  event.preventDefault();
  event.returnValue = "";
}
export const readNoteDraft = (id: string) => drafts.get(id);
export const readNoteBase = (id: string) => bases.get(id);
export function pendingNoteDrafts(userId: string) {
  const prefix = `${userId}:`;
  return [...drafts.entries()]
    .filter(([key]) => key.startsWith(prefix))
    .map(([key, text]) => ({
      key,
      id: key.slice(prefix.length),
      text,
      base: bases.get(key) ?? "",
    }));
}
export function clearNoteDrafts() {
  drafts.clear();
  bases.clear();
  if (typeof window !== "undefined")
    window.removeEventListener("beforeunload", warnBeforeUnload);
}
export function writeNoteDraft(id: string, text: string, saved: string) {
  if (text === saved) {
    drafts.delete(id);
    bases.delete(id);
  } else {
    if (!bases.has(id)) bases.set(id, saved);
    drafts.set(id, text);
  }
  if (typeof window === "undefined") return;
  window.removeEventListener("beforeunload", warnBeforeUnload);
  if (drafts.size) window.addEventListener("beforeunload", warnBeforeUnload);
}
export function acknowledgeNoteDraft(id: string, saved: string) {
  if (drafts.get(id) === saved) writeNoteDraft(id, saved, saved);
  else if (drafts.has(id)) bases.set(id, saved);
}
