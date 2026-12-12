import { validateBackup } from "./progress-core";
import type { ProgressDocument } from "./types";
export type AccountSnapshot = {
  userId: string;
  revision: number;
  document: ProgressDocument;
};
export async function loadAccountProgress(
  userId: string,
): Promise<AccountSnapshot> {
  const response = await fetch("/api/account/progress", { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "读取账号记录失败，请重试。");
  if (data.userId !== userId) throw new Error("账号已切换，请重新打开页面。");
  return { ...data, document: validateBackup(data.document) };
}
export async function updateAccountProgress(
  userId: string,
  mutate: (p: ProgressDocument) => ProgressDocument,
): Promise<ProgressDocument> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await loadAccountProgress(userId);
    const document = validateBackup(mutate(current.document));
    const response = await fetch("/api/account/progress", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ownerId: userId,
        revision: current.revision,
        document,
      }),
    });
    const data = await response.json();
    if (response.status === 409) continue;
    if (!response.ok) throw new Error(data.error || "账号保存失败，请重试。");
    if (data.userId !== userId) throw new Error("账号已切换，请重新打开页面。");
    return validateBackup(data.document);
  }
  throw new Error("其他设备正在更新记录，请稍后重试；当前输入尚未保存。");
}
