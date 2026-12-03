// Đọc phiếu mua hàng gõ nhanh, mỗi dòng một món:
//   gas 10k
//   gà 120k
//   nước mắm 20.000
//   thịt bò 1tr2
// Số tiền nằm ở cuối dòng (hoặc đầu dòng). Hiểu các cách viết: 10k, 10 nghìn,
// 10.000, 10,000, 10000đ, 1tr, 1tr5, 1.5tr. Số trơn dưới 1000 hiểu là nghìn
// (gà 20 = 20.000đ).

export type ParsedLine =
  | { ok: true; name: string; amount: number }
  | { ok: false; raw: string; error: string };

const UNIT = "(k|K|nghìn|nghin|ngàn|ngan|n|tr|triệu|trieu|m|M|đ|d|vnd|VND|vnđ|VNĐ)";
const NUM = "(\\d+(?:[.,]\\d+)*)";
const TAIL_RE = new RegExp(`${NUM}\\s*(?:${UNIT}(\\d{1,3})?)?\\s*$`);
const HEAD_RE = new RegExp(`^${NUM}\\s*(?:${UNIT}(\\d{1,3})?)?\\s+`);

function toAmount(numStr: string, unitRaw: string | undefined, after: string | undefined): number | null {
  const unit = (unitRaw ?? "").toLowerCase();
  const isK = ["k", "nghìn", "nghin", "ngàn", "ngan", "n"].includes(unit);
  const isTr = ["tr", "triệu", "trieu", "m"].includes(unit);

  // "1tr5" = 1,5 triệu; "10k5" = 10.500
  const fraction = after ? Number(`0.${after}`) : 0;

  if (isK || isTr) {
    const n = Number(numStr.replace(",", ".")) + fraction;
    if (!Number.isFinite(n)) return null;
    return Math.round(n * (isTr ? 1_000_000 : 1_000));
  }

  if (after) return null; // chữ số lạc sau số tiền, không rõ nghĩa
  // 10.000 / 10,000 / 1.200.000 → bỏ dấu phân cách hàng nghìn
  const grouped = /^\d{1,3}([.,]\d{3})+$/.test(numStr);
  const n = grouped ? Number(numStr.replace(/[.,]/g, "")) : Number(numStr.replace(",", "."));
  if (!Number.isFinite(n)) return null;
  return Math.round(n < 1000 ? n * 1000 : n);
}

export function parsePurchaseLine(line: string): ParsedLine | null {
  const raw = line.trim().replace(/^[-•*+·]\s*/, "");
  if (!raw) return null;

  let match = raw.match(TAIL_RE);
  let name = "";
  if (match && match.index! > 0) {
    name = raw.slice(0, match.index);
  } else {
    match = raw.match(HEAD_RE);
    if (match) name = raw.slice(match[0].length);
  }
  if (!match) return { ok: false, raw, error: "Thiếu số tiền" };

  name = name.trim().replace(/[\s:=\-–]+$/, "").trim();
  if (!name) return { ok: false, raw, error: "Thiếu tên món" };

  const amount = toAmount(match[1], match[2], match[3]);
  if (amount === null || amount <= 0) return { ok: false, raw, error: "Số tiền không rõ" };
  if (amount > 1_000_000_000) return { ok: false, raw, error: "Số tiền quá lớn" };

  return { ok: true, name: name.slice(0, 120), amount };
}

export function parsePurchaseText(text: string): ParsedLine[] {
  return text
    .split(/\r?\n/)
    .map(parsePurchaseLine)
    .filter((l): l is ParsedLine => l !== null);
}

// Ngược lại: món đã lưu → dòng chữ để sửa ("gas 10k").
export function formatPurchaseLine(name: string, amount: number): string {
  if (amount >= 1_000_000 && amount % 100_000 === 0) {
    return `${name} ${String(amount / 1_000_000).replace(".", ",")}tr`;
  }
  if (amount % 1000 === 0) return `${name} ${amount / 1000}k`;
  return `${name} ${amount}`;
}
