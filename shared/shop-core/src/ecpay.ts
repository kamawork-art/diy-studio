import { createHash, timingSafeEqual } from "node:crypto";

/**
 * 綠界（ECPay）全方位金流：建立付款表單、驗證伺服器通知的 CheckMacValue。
 * 金鑰（MerchantID、HashKey、HashIV）由使用者自己貼 Vercel，程式只從環境變數讀，不印出來。
 * 我們以「伺服器通知（ReturnURL）」為準，瀏覽器回站頁只顯示結果，不改訂單。
 */
export interface EcpayConfig {
  merchantId: string;
  hashKey: string;
  hashIv: string;
  /** 測試環境或正式環境 */
  stage: boolean;
}

export function ecpayConfigFromEnv(env: Record<string, string | undefined>): EcpayConfig | null {
  const merchantId = env.ECPAY_MERCHANT_ID?.trim();
  const hashKey = env.ECPAY_HASH_KEY?.trim();
  const hashIv = env.ECPAY_HASH_IV?.trim();
  if (!merchantId || !hashKey || !hashIv) return null;
  return { merchantId, hashKey, hashIv, stage: env.ECPAY_STAGE !== "false" };
}

export const ecpayCheckoutUrl = (cfg: EcpayConfig) =>
  cfg.stage ? "https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5" : "https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5";

/** 綠界規定的網址編碼（.NET HttpUtility.UrlEncode 再轉小寫） */
export function dotnetUrlEncode(s: string): string {
  return encodeURIComponent(s)
    .replace(/%20/g, "+")
    .replace(/'/g, "%27")
    .replace(/~/g, "%7e")
    .toLowerCase()
    .replace(/%2d/g, "-")
    .replace(/%5f/g, "_")
    .replace(/%2e/g, ".")
    .replace(/%21/g, "!")
    .replace(/%2a/g, "*")
    .replace(/%28/g, "(")
    .replace(/%29/g, ")");
}

export function checkMacValue(params: Record<string, string>, cfg: Pick<EcpayConfig, "hashKey" | "hashIv">): string {
  const keys = Object.keys(params)
    .filter((k) => k !== "CheckMacValue")
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  const raw = `HashKey=${cfg.hashKey}&${keys.map((k) => `${k}=${params[k]}`).join("&")}&HashIV=${cfg.hashIv}`;
  return createHash("sha256").update(dotnetUrlEncode(raw)).digest("hex").toUpperCase();
}

export function verifyCheckMac(params: Record<string, string>, cfg: Pick<EcpayConfig, "hashKey" | "hashIv">): boolean {
  const given = params.CheckMacValue;
  if (!given) return false;
  const want = checkMacValue(params, cfg);
  const a = Buffer.from(given.toUpperCase());
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface CheckoutInput {
  merchantTradeNo: string;
  /** 台灣時間 yyyy/MM/dd HH:mm:ss */
  tradeDate: string;
  amount: number;
  itemName: string;
  description: string;
  returnUrl: string;
  clientBackUrl: string;
  payMethod: "credit" | "cvs_code" | "atm";
  /** 超商代碼繳費期限（分鐘）、ATM 期限（天） */
  cvsExpireMinutes?: number;
  atmExpireDays?: number;
  paymentInfoUrl?: string;
}

const CHOOSE: Record<CheckoutInput["payMethod"], string> = { credit: "Credit", cvs_code: "CVS", atm: "ATM" };

export function buildCheckoutParams(cfg: EcpayConfig, i: CheckoutInput): Record<string, string> {
  const p: Record<string, string> = {
    MerchantID: cfg.merchantId,
    MerchantTradeNo: i.merchantTradeNo,
    MerchantTradeDate: i.tradeDate,
    PaymentType: "aio",
    TotalAmount: String(i.amount),
    TradeDesc: i.description.slice(0, 200),
    ItemName: i.itemName.slice(0, 400),
    ReturnURL: i.returnUrl,
    ClientBackURL: i.clientBackUrl,
    ChoosePayment: CHOOSE[i.payMethod],
    EncryptType: "1",
  };
  if (i.payMethod === "cvs_code") p.StoreExpireDate = String(i.cvsExpireMinutes ?? 4320);
  if (i.payMethod === "atm") p.ExpireDate = String(i.atmExpireDays ?? 3);
  if (i.paymentInfoUrl && i.payMethod !== "credit") p.PaymentInfoURL = i.paymentInfoUrl;
  p.CheckMacValue = checkMacValue(p, cfg);
  return p;
}

/** 台灣時間字串 yyyy/MM/dd HH:mm:ss */
export function taipeiTime(d = new Date()): string {
  const t = new Date(d.getTime() + 8 * 3600_000).toISOString();
  return `${t.slice(0, 4)}/${t.slice(5, 7)}/${t.slice(8, 10)} ${t.slice(11, 19)}`;
}

/** 綠界電子地圖（選超商門市） */
export const ecpayMapUrl = (cfg: EcpayConfig) =>
  cfg.stage ? "https://logistics-stage.ecpay.com.tw/Express/map" : "https://logistics.ecpay.com.tw/Express/map";

export function buildMapParams(cfg: EcpayConfig, o: { subType: "UNIMARTC2C" | "FAMIC2C"; tradeNo: string; replyUrl: string }): Record<string, string> {
  return {
    MerchantID: cfg.merchantId,
    MerchantTradeNo: o.tradeNo,
    LogisticsType: "CVS",
    LogisticsSubType: o.subType,
    IsCollection: "N",
    ServerReplyURL: o.replyUrl,
  };
}
