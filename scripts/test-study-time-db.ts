// Run the gated integration suite only against the local development database.
if (
  !process.env.DATABASE_URL ||
  !["127.0.0.1", "localhost"].includes(
    new URL(process.env.DATABASE_URL).hostname,
  )
) {
  throw new Error("Study-time integration tests require the local database.");
}
process.env.HSK_ACCOUNT_TEST_DB = process.env.DATABASE_URL;
await import("../tests/study-time-server.test");
await import("../tests/study-time-route.test");
export {};
