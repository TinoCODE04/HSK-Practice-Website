import test from "node:test";
import assert from "node:assert/strict";
import {
  readableAvatarPath,
  validAvatarObjectPath,
} from "../lib/avatar-naming";
const version = "89dd6093-771e-447b-8cd2-41ad0f627dcb";
test("avatar names expose account and source stem with unique stable account isolation", () => {
  const a = readableAvatarPath("owner-a", "TinoTino", "猫咪照片.PNG", version);
  assert.match(
    a,
    /^avatars\/TinoTino--[a-f0-9]{12}\/猫咪照片--89dd6093-771e-447b-8cd2-41ad0f627dcb\.jpg$/,
  );
  assert.notEqual(
    a,
    readableAvatarPath("owner-b", "TinoTino", "猫咪照片.PNG", version),
  );
  assert.ok(validAvatarObjectPath(a, version));
});
test("filenames cannot escape folders or introduce control, URL or misleading extension syntax", () => {
  for (const source of [
    "../../secret.png",
    "C:\\private\\猫.webp",
    "https://other.test/a.png",
    "\u202efile\u0000.png",
    "...",
    "😀.jpg",
    "a".repeat(500) + ".png",
  ]) {
    const path = readableAvatarPath("a", "../Tino/\u202e", source, version);
    assert.equal(path.split("/").length, 3);
    assert.ok(validAvatarObjectPath(path, version));
    assert.ok(path.length < 220);
  }
  for (const path of [
    "https://elsewhere.test/photo.jpg",
    "avatars/a/../../secret.jpg",
    "avatars/a\\b/photo.jpg",
  ])
    assert.equal(validAvatarObjectPath(path, version), false);
});
