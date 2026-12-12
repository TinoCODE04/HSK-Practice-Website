import test from "node:test";
import assert from "node:assert/strict";
import {
  safeReturnPath,
  normalizeUsername,
  validateCredentials,
  canSaveText,
} from "../lib/account-policy";
import {
  writeNoteDraft,
  readNoteBase,
  readNoteDraft,
  acknowledgeNoteDraft,
  clearNoteDrafts,
} from "../lib/note-drafts";

test("login redirect accepts local learning paths and rejects external or auth loops", () => {
  assert.equal(safeReturnPath("/vocabulary?q=爱护"), "/vocabulary?q=爱护");
  for (const path of [
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/login",
    "/api/auth/sign-out",
    "/%2f%2fevil.test",
    "/%5cevil.test",
  ])
    assert.equal(safeReturnPath(path), "/");
});
test("dirty text keeps its edit baseline across a remote refresh or deletion", () => {
  assert.equal(canSaveText("remote edit", "original", "my dirty edit"), false);
  assert.equal(canSaveText("", "original", "my dirty edit"), false);
  assert.equal(
    canSaveText(
      "my prior save",
      "original",
      "my latest typing",
      "my prior save",
    ),
    true,
  );
  assert.equal(canSaveText("original", "original", "my dirty edit"), true);
  assert.equal(
    canSaveText("same final text", "original", "same final text"),
    true,
  );
});
test("account-scoped note draft retains the original baseline until acknowledged", () => {
  clearNoteDrafts();
  writeNoteDraft("user-a:word", "dirty", "original");
  writeNoteDraft("user-a:word", "new typing", "remote changed");
  assert.equal(readNoteBase("user-a:word"), "original");
  assert.equal(readNoteDraft("user-b:word"), undefined);
  acknowledgeNoteDraft("user-a:word", "dirty");
  assert.equal(readNoteBase("user-a:word"), "dirty");
  clearNoteDrafts();
  assert.equal(readNoteDraft("user-a:word"), undefined);
});
test("username uniqueness is normalized, Chinese names supported, passwords never normalized", () => {
  assert.equal(
    validateCredentials("student01", "1234567890", "1234567891", "en"),
    "Passwords do not match.",
  );
  assert.equal(normalizeUsername(" Student01 "), "student01");
  assert.equal(normalizeUsername("Ｓｔｕｄｅｎｔ01"), "student01");
  assert.equal(
    validateCredentials("学习者甲", " 1234567890 ", " 1234567890 "),
    "",
  );
  assert.match(validateCredentials("a", "1234567890", "1234567890"), /用户名/);
  assert.match(validateCredentials("student01", "short", "short"), /密码/);
  assert.match(
    validateCredentials("student01", "1234567890", "1234567891"),
    /一致/,
  );
});
