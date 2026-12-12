import { createHash } from "node:crypto";
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
export function readableAvatarPath(
  userId: string,
  username: string,
  originalName: string,
  version: string,
) {
  if (!uuid.test(version)) throw new Error("Invalid avatar version.");
  const account =
    Array.from(
      username
        .normalize("NFKC")
        .trim()
        .replace(/[^\p{L}\p{N}_-]/gu, "_"),
    )
      .slice(0, 24)
      .join("") || "user";
  const basename =
    originalName.normalize("NFKC").split(/[\\/]/).pop() || "avatar";
  const stem =
    Array.from(
      basename
        .replace(/\.[^.]*$/, "")
        .replace(/[^\p{L}\p{N}._ ()-]/gu, "_")
        .replace(/^[. ]+|[. ]+$/g, ""),
    )
      .slice(0, 70)
      .join("") || "avatar";
  const owner = createHash("sha256").update(userId).digest("hex").slice(0, 12);
  return `avatars/${account}--${owner}/${stem}--${version}.jpg`;
}
export function validAvatarObjectPath(path: string, version: string) {
  const parts = path.split("/");
  return (
    uuid.test(version) &&
    parts.length === 3 &&
    parts[0] === "avatars" &&
    /^[\p{L}\p{N}_-]{1,100}$/u.test(parts[1]) &&
    /^[\p{L}\p{N}._ ()-]{1,250}$/u.test(parts[2]) &&
    (parts[2] === `${version}.jpg` || parts[2].endsWith(`--${version}.jpg`))
  );
}
