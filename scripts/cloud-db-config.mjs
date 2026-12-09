export function cloudConfig(env) {
  function validate(value, key) {
    if (!value) throw new Error(`缺少 ${key}，请填写 .env.cloud。`);
    let url;
    try {
      url = new URL(value);
    } catch {
      throw new Error(`${key} 不是有效数据库连接地址。`);
    }
    if (!["postgres:", "postgresql:"].includes(url.protocol))
      throw new Error(`${key} 必须使用 PostgreSQL 连接地址。`);
    if (
      ["localhost", "127.0.0.1", "[::1]", "0.0.0.0"].includes(
        url.hostname.toLowerCase(),
      )
    )
      throw new Error(
        "云端初始化不能使用本机数据库地址，请填写线上数据库连接串。",
      );
    if (
      !["require", "verify-ca", "verify-full"].includes(
        url.searchParams.get("sslmode"),
      )
    )
      throw new Error(
        `${key} 需要 TLS，请使用数据库控制台提供的含 sslmode=require 的连接串。`,
      );
    return value;
  }
  const appUrl = validate(env.DATABASE_URL, "DATABASE_URL");
  return {
    appUrl,
    importUrl: env.DATABASE_DIRECT_URL
      ? validate(env.DATABASE_DIRECT_URL, "DATABASE_DIRECT_URL")
      : appUrl,
  };
}
export function redactCloudError(message, urls) {
  let result = String(message);
  for (const raw of urls.filter(Boolean)) {
    result = result.replaceAll(raw, "[数据库连接地址已隐藏]");
    try {
      const password = new URL(raw).password;
      if (password)
        for (const secret of [password, decodeURIComponent(password)])
          result = result.replaceAll(secret, "[已隐藏]");
    } catch {
      /* Invalid URLs are never printed by validation. */
    }
  }
  return result;
}
