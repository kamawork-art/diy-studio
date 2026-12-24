import assert from "node:assert/strict";
import { test } from "node:test";
import { adminConfigured, passwordHints, passwordOk } from "../src/web.js";

const S = "s".repeat(32);
const env = (p: string) => ({ ADMIN_PASSWORD: p, SESSION_SECRET: S });

test("管理密碼：貼上時多出的空白、換行、全形字不影響登入", () => {
  for (const stored of ["Test-pass-0001", " Test-pass-0001\n", "\u200bTest-pass-0001\r\n", "Ｔｅｓｔ－ｐａｓｓ－０００１"])
    for (const given of ["Test-pass-0001", "Test-pass-0001 ", "Ｔest-pass-0001"]) assert.equal(passwordOk(env(stored), given), true, JSON.stringify([stored, given]));
});
test("管理密碼：內容不同、大小寫不同、空白一律不通過", () => {
  for (const g of ["", " ", "test-pass-0001", "Test-pass-0002", "Test-pass-000", "Test pass-0001"]) assert.equal(passwordOk(env("Test-pass-0001"), g), false, g);
  assert.equal(adminConfigured(env("abc" + " ".repeat(20))), false);
  assert.equal(passwordOk(env(" ".repeat(20)), ""), false);
});
test("管理密碼不符的紀錄只有是與否，不含內容", () => {
  const h = passwordHints(env('"Test-pass-0001"'), "Test-pass-0001");
  assert.ok(Object.values(h).every((v) => typeof v === "boolean"));
  assert.equal(h.storedQuoted, true);
  assert.equal(passwordHints(env("Test-pass-0001"), "test-pass-0001").caseOnly, true);
});
