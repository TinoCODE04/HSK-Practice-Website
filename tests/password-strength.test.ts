import assert from "node:assert/strict";
import test from "node:test";
import { assessPasswordStrength } from "../lib/password-strength";

test("empty and short passwords do not receive a strong rating", async () => {
  assert.equal(await assessPasswordStrength(""), null);
  const short = await assessPasswordStrength("xR8!vP2@");
  assert.equal(short?.label, "Weak");
  assert.match(short!.hint, /at least 10 characters/i);
});

test("common passwords, sequences and repeated characters remain weak", async () => {
  for (const password of [
    "1234567890",
    "Password123!",
    "aaaaaaaaaaaaaaa",
    "qwertyuiop123",
  ]) {
    const result = await assessPasswordStrength(password);
    assert.equal(result?.label, "Weak");
    assert.ok(result.hint.length > 0);
  }
});

test("long unrelated passphrases and generated passwords can be very strong", async () => {
  for (const password of ["velvet cedar orbit marigold", "gT9!kR4@pV7#nL2$"]) {
    const result = await assessPasswordStrength(password);
    assert.equal(result?.label, "Very strong");
    assert.equal(result.level, 4);
    assert.equal("password" in result, false);
  }
});

test("moderate passwords receive distinct fair and strong feedback", async () => {
  assert.equal((await assessPasswordStrength("cobaltpeach"))?.label, "Fair");
  assert.equal((await assessPasswordStrength("xR8!vP2@ab"))?.label, "Strong");
});

test("username and email are considered without storing them in the result", async () => {
  const password = "learningtiger2099";
  const withoutIdentity = await assessPasswordStrength(password);
  const withUsername = await assessPasswordStrength(
    password,
    "learningtiger2099",
  );
  const withEmail = await assessPasswordStrength(
    password,
    "",
    "learningtiger2099@example.com",
  );
  assert.ok(withUsername!.level < withoutIdentity!.level);
  assert.equal(withUsername?.label, "Weak");
  assert.equal(withEmail?.label, "Weak");
  assert.ok(!JSON.stringify(withEmail).includes(password));
});
