// Keep an unsaved editor alive across client-side page changes. Public content
// and IndexedDB records are untouched until the normal save succeeds.
const drafts = new Map<string, string>();
function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!drafts.size) return;
  event.preventDefault();
  event.returnValue = "";
}
export const readNoteDraft = (id: string) => drafts.get(id);
export function writeNoteDraft(id: string, text: string, saved: string) {
  if (text === saved) drafts.delete(id);
  else drafts.set(id, text);
  if (typeof window === "undefined") return;
  window.removeEventListener("beforeunload", warnBeforeUnload);
  if (drafts.size) window.addEventListener("beforeunload", warnBeforeUnload);
}
export function acknowledgeNoteDraft(id: string, saved: string) {
  if (drafts.get(id) === saved) writeNoteDraft(id, saved, saved);
}
