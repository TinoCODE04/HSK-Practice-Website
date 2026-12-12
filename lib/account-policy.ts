export function normalizeUsername(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase();
}
export function canSaveText(
  current: string,
  base: string,
  next: string,
  lastOwnWrite?: string,
): boolean {
  return (
    current === base ||
    current === next ||
    (lastOwnWrite !== undefined && current === lastOwnWrite)
  );
}
export function validUsername(value: string): boolean {
  return /^[\p{L}\p{N}_-]{3,24}$/u.test(normalizeUsername(value));
}
export function validateCredentials(
  username: string,
  password: string,
  confirmation: string,
  language: "zh" | "en" = "zh",
): string {
  if (!validUsername(username))
    return language === "en"
      ? "Use 3–24 letters, numbers, _ or - for your username."
      : "用户名需为 3–24 个字母、汉字、数字、下划线或短横线。";
  if (password.length < 10 || password.length > 128)
    return language === "en"
      ? "Use 10–128 characters for your password."
      : "密码需为 10–128 个字符。";
  if (password !== confirmation)
    return language === "en"
      ? "Passwords do not match."
      : "两次输入的密码不一致。";
  return "";
}
export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return "/";
  }
  if (
    /[\\\u0000-\u001f]/.test(decoded) ||
    decoded.startsWith("//") ||
    /^\/(?:login|register|forgot-password|reset-password|verify-email|api)(?:[/?#]|$)/.test(
      decoded,
    )
  )
    return "/";
  return value;
}
