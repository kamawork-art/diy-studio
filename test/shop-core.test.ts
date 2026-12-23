import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCheckoutParams, canMove, checkMacValue, dotnetUrlEncode, newOrderNo, shippingFee, verifyCheckMac, DEFAULT_SHIPPING } from "../shared/shop-core/src/index.js";

test("狀態只能照路線走", () => {
  assert.equal(canMove("pending_payment", "paid"), true);
  assert.equal(canMove("pending_payment", "shipped"), false);
  assert.equal(canMove("cancelled", "paid"), false);
  assert.equal(canMove("in_production", "shipped"), true);
});

test("運費與免運門檻", () => {
  assert.equal(shippingFee(DEFAULT_SHIPPING, "home", 500), 120);
  assert.equal(shippingFee({ ...DEFAULT_SHIPPING, freeOver: 1000 }, "cvs_711", 1000), 0);
  assert.throws(() => shippingFee({ ...DEFAULT_SHIPPING, enabled: { ...DEFAULT_SHIPPING.enabled, home: false } }, "home", 1));
});

test("訂單編號格式：DS＋台灣日期＋6 碼", () => {
  assert.match(newOrderNo(new Date("2026-12-20T17:00:00Z")), /^DS261221[A-Z2-9]{6}$/);
});

test("綠界網址編碼：照 .NET 規則（空白變 +、保留 -_.!*()、轉小寫）", () => {
  assert.equal(dotnetUrlEncode("A b-_.!*()~&="), "a+b-_.!*()%7e%26%3d");
});

test("CheckMacValue：自己算的能驗過、改一個字就驗不過（用假金鑰）", () => {
  const cfg = { hashKey: "testkey000000000", hashIv: "testiv0000000000" };
  const p = { MerchantID: "0000000", MerchantTradeNo: "DS261221ABCDEF01", RtnCode: "1", TradeAmt: "450", TradeNo: "T1" };
  const signed = { ...p, CheckMacValue: checkMacValue(p, cfg) };
  assert.match(signed.CheckMacValue, /^[0-9A-F]{64}$/);
  assert.equal(verifyCheckMac(signed, cfg), true);
  assert.equal(verifyCheckMac({ ...signed, TradeAmt: "1" }, cfg), false);
  assert.equal(verifyCheckMac({ ...p }, cfg), false);
});

test("付款表單：金額、付款方式、簽章都在", () => {
  const p = buildCheckoutParams(
    { merchantId: "0000000", hashKey: "testkey000000000", hashIv: "testiv0000000000", stage: true },
    { merchantTradeNo: "DS1", tradeDate: "2026/12/21 10:00:00", amount: 450, itemName: "帆布袋 x1", description: "DIY", returnUrl: "https://x.example/r", clientBackUrl: "https://x.example/b", payMethod: "atm" },
  );
  assert.equal(p.TotalAmount, "450");
  assert.equal(p.ChoosePayment, "ATM");
  assert.equal(p.ExpireDate, "3");
  assert.ok(verifyCheckMac(p, { hashKey: "testkey000000000", hashIv: "testiv0000000000" }));
});
