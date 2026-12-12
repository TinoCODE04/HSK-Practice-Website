if (
  !process.env.DATABASE_URL ||
  !["localhost", "127.0.0.1"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
)
  throw new Error("Use the local database for unlink verification.");
process.env.HSK_ACCOUNT_TEST_DB = process.env.DATABASE_URL;
await import("../tests/google-unlink.integration.test");
export {};
