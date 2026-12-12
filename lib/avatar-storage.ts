import { createHash, randomUUID } from "node:crypto";
import { AvatarError, MAX_AVATAR_DATA_URL } from "./avatar";
import { validAvatarObjectPath } from "./avatar-naming";

const versionPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const avatarReference = (version: string) =>
  `/api/account/avatar?v=${version}`;
export function avatarPath(userId: string, version: string) {
  return `avatars/${createHash("sha256").update(userId).digest("hex")}/${version}.jpg`;
}
function currentVersion(image: string | null) {
  const version = image?.startsWith("/api/account/avatar?v=")
    ? image.slice(22)
    : "";
  return version && versionPattern.test(version) ? version : null;
}
export type AvatarChange = { image: string | null; warning?: string };
type Dependencies = {
  readImage: (id: string) => Promise<string | null>;
  replaceImage: (
    id: string,
    old: string | null,
    image: string | null,
  ) => Promise<boolean>;
  put: (path: string, bytes: Uint8Array) => Promise<void>;
  get: (path: string) => Promise<Uint8Array | null>;
  remove: (path: string) => Promise<void>;
  enqueue: (
    userId: string,
    version: string,
    notBefore: number,
    pathname?: string,
    originalName?: string,
  ) => Promise<void>;
  newPath?: (
    userId: string,
    version: string,
    originalName: string,
  ) => Promise<string>;
  objectPath?: (userId: string, version: string) => Promise<string | null>;
  pending: (userId: string, now: number) => Promise<string[]>;
  complete: (userId: string, version: string) => Promise<void>;
  removeCandidate?: (
    userId: string,
    version: string,
    path: string,
  ) => Promise<void>;
  now?: () => number;
};

export function createAvatarManager(deps: Dependencies) {
  const now = deps.now || Date.now;
  async function objectPath(userId: string, version: string) {
    const path =
      (await deps.objectPath?.(userId, version)) || avatarPath(userId, version);
    if (!validAvatarObjectPath(path, version))
      throw new AvatarError("头像路径无效，请联系网站管理员。", 500);
    return path;
  }
  async function cleanup(userId: string) {
    try {
      for (const version of await deps.pending(userId, now())) {
        if (!versionPattern.test(version)) continue;
        if (currentVersion(await deps.readImage(userId)) === version) continue;
        const path = await objectPath(userId, version);
        if (deps.removeCandidate)
          await deps.removeCandidate(userId, version, path);
        else {
          await deps.remove(path);
          await deps.complete(userId, version);
        }
      }
      return true;
    } catch {
      console.warn("Private avatar cleanup is pending.");
      return false;
    }
  }
  return {
    async save(
      userId: string,
      data: string | null,
      originalName = "avatar.jpg",
    ): Promise<AvatarChange> {
      const previous = await deps.readImage(userId);
      const previousVersion = currentVersion(previous);
      const version = data ? randomUUID() : null;
      const path = version
        ? deps.newPath
          ? await deps.newPath(userId, version, originalName)
          : avatarPath(userId, version)
        : null;
      if (path && version && !validAvatarObjectPath(path, version))
        throw new AvatarError("头像路径无效。", 500);
      const image = version ? avatarReference(version) : null;
      if (
        data &&
        (!data.startsWith("data:image/jpeg;base64,") ||
          data.length > MAX_AVATAR_DATA_URL)
      )
        throw new AvatarError("头像处理结果无效，请重新选择图片。");
      // Persist candidates before the external write. The grace period prevents
      // reconciliation racing a slow upload or an ambiguously committed UPDATE.
      if (version && path)
        await deps.enqueue(
          userId,
          version,
          now() + 10 * 60 * 1000,
          path,
          originalName.normalize("NFKC").replace(/\p{C}/gu, "").slice(0, 255),
        );
      if (previousVersion)
        await deps.enqueue(
          userId,
          previousVersion,
          now(),
          await objectPath(userId, previousVersion),
        );
      let uploaded = false;
      try {
        if (path && data)
          await deps.put(path, Buffer.from(data.split(",")[1], "base64"));
        uploaded = true;
        if (!(await deps.replaceImage(userId, previous, image)))
          throw new AvatarError("头像已在其他页面更新，请刷新后重试。", 409);
      } catch (error) {
        if (error instanceof AvatarError && error.status === 409) {
          if (version) await deps.enqueue(userId, version, now());
          await cleanup(userId);
          throw error;
        }
        // A lost response does not prove that the UPDATE failed. Never delete a
        // possibly-current object; durable candidates can be reconciled later.
        let committed = false;
        if (uploaded) {
          try {
            committed = (await deps.readImage(userId)) === image;
          } catch {}
        }
        if (!committed) throw error;
      }
      const cleaned = await cleanup(userId);
      return {
        image,
        ...(cleaned
          ? {}
          : { warning: "未完成的上传文件暂未清理，请稍后重试。" }),
      };
    },
    cleanup,
    async read(userId: string, version: string): Promise<Uint8Array | null> {
      if (!versionPattern.test(version)) return null;
      const image = await deps.readImage(userId);
      if (currentVersion(image) !== version) return null;
      return deps.get(await objectPath(userId, version));
    },
  };
}
