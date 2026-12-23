/**
 * 訂單狀態與運費（shop-core）。
 * 狀態只能照下面的路線走；後台人工改狀態也一樣要照這張表，並寫進訂單紀錄。
 */

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "in_production",
  "shipped",
  "arrived",
  "completed",
  "cancelled",
  "payment_expired",
  "refunding",
  "refunded",
  "shipping_issue",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "待付款",
  paid: "已付款",
  in_production: "製作中",
  shipped: "已出貨",
  arrived: "已到店／已送達",
  completed: "完成",
  cancelled: "已取消",
  payment_expired: "付款逾期取消",
  refunding: "退款中",
  refunded: "已退款",
  shipping_issue: "物流異常",
};

/** 顏色代表資料：每個狀態一個 Bootstrap 顏色 */
export const STATUS_TONE: Record<OrderStatus, string> = {
  pending_payment: "warning",
  paid: "primary",
  in_production: "info",
  shipped: "info",
  arrived: "success",
  completed: "success",
  cancelled: "secondary",
  payment_expired: "secondary",
  refunding: "danger",
  refunded: "secondary",
  shipping_issue: "danger",
};

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["paid", "cancelled", "payment_expired"],
  paid: ["in_production", "refunding", "cancelled"],
  in_production: ["shipped", "refunding"],
  shipped: ["arrived", "shipping_issue"],
  arrived: ["completed", "shipping_issue"],
  completed: ["refunding"],
  cancelled: [],
  payment_expired: [],
  refunding: ["refunded"],
  refunded: [],
  shipping_issue: ["shipped", "arrived", "refunding"],
};

export function canMove(from: OrderStatus, to: OrderStatus): boolean {
  return NEXT[from]?.includes(to) ?? false;
}
export function nextStatuses(from: OrderStatus): OrderStatus[] {
  return [...(NEXT[from] ?? [])];
}
export function isStatus(v: unknown): v is OrderStatus {
  return typeof v === "string" && (ORDER_STATUSES as readonly string[]).includes(v);
}
/** 廠商可以做的狀態變更（只有製作、出貨這段） */
export const VENDOR_MOVES: [OrderStatus, OrderStatus][] = [
  ["paid", "in_production"],
  ["in_production", "shipped"],
];

export const SHIP_METHODS = ["cvs_711", "cvs_family", "home"] as const;
export type ShipMethod = (typeof SHIP_METHODS)[number];
export const SHIP_LABEL: Record<ShipMethod, string> = { cvs_711: "7-ELEVEN 取貨", cvs_family: "全家取貨", home: "宅配到府" };

export const PAY_METHODS = ["credit", "cvs_code", "atm"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const PAY_LABEL: Record<PayMethod, string> = { credit: "信用卡", cvs_code: "超商代碼繳費", atm: "ATM 轉帳" };

export interface ShippingRules {
  fees: Record<ShipMethod, number>;
  /** 滿多少免運（0＝不免運） */
  freeOver: number;
  enabled: Record<ShipMethod, boolean>;
}
export const DEFAULT_SHIPPING: ShippingRules = {
  fees: { cvs_711: 60, cvs_family: 60, home: 120 },
  freeOver: 0,
  enabled: { cvs_711: true, cvs_family: true, home: true },
};

export function shippingFee(rules: ShippingRules, method: ShipMethod, subtotal: number): number {
  if (!rules.enabled[method]) throw new Error("ship_disabled");
  if (rules.freeOver > 0 && subtotal >= rules.freeOver) return 0;
  return rules.fees[method];
}

/** 訂單編號：DS＋日期＋6 碼隨機（不能用來猜別人的訂單，查詢另外要查詢碼） */
export function newOrderNo(now = new Date(), rand: () => number = Math.random): string {
  const t = new Date(now.getTime() + 8 * 3600_000); // 台灣時間
  const ymd = t.toISOString().slice(2, 10).replace(/-/g, "");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(rand() * chars.length)];
  return `DS${ymd}${s}`;
}
