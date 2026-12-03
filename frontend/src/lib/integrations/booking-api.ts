import { createHash } from "node:crypto";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type IntegrationBookingInput = {
  idempotencyKey: string;
  guestName: string;
  phone: string | null;
  checkIn: string;
  checkOut: string;
  deposit: number;
  agreedPrice: number;
  adults: number;
  children: number;
  unitIds: string[];
  note: string | null;
  // Tên nguồn khách (vd "Zalo"), tuỳ chọn; ánh xạ sang guest_sources ở route.
  sourceName: string | null;
};

type ParseResult =
  | { ok: true; value: IntegrationBookingInput }
  | { ok: false };

function isCalendarDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function nullableTrimmedString(value: unknown): string | null | undefined {
  if (value === null) return null;
  if (typeof value !== "string") return undefined;
  return value.trim() || null;
}

export function parseIntegrationBookingInput(value: unknown): ParseResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false };
  const body = value as Record<string, unknown>;

  if (typeof body.idempotencyKey !== "string" || !body.idempotencyKey.trim()) {
    return { ok: false };
  }
  if (typeof body.guestName !== "string" || !body.guestName.trim()) return { ok: false };
  if (typeof body.checkIn !== "string" || !isCalendarDate(body.checkIn)) return { ok: false };
  if (typeof body.checkOut !== "string" || !isCalendarDate(body.checkOut)) return { ok: false };
  if (body.checkIn >= body.checkOut) return { ok: false };
  if (typeof body.deposit !== "number" || !Number.isFinite(body.deposit) || body.deposit < 0) {
    return { ok: false };
  }
  if (
    typeof body.agreedPrice !== "number" ||
    !Number.isFinite(body.agreedPrice) ||
    body.agreedPrice < 0
  ) {
    return { ok: false };
  }
  if (typeof body.adults !== "number" || !Number.isInteger(body.adults) || body.adults < 1) return { ok: false };
  if (typeof body.children !== "number" || !Number.isInteger(body.children) || body.children < 0) return { ok: false };
  if (!Array.isArray(body.unitIds) || body.unitIds.length === 0) return { ok: false };
  if (!body.unitIds.every((unitId) => typeof unitId === "string" && UUID_RE.test(unitId))) {
    return { ok: false };
  }

  const unitIds = body.unitIds.map((unitId) => unitId.toLowerCase()).sort();
  if (new Set(unitIds).size !== unitIds.length) return { ok: false };

  const phone = nullableTrimmedString(body.phone);
  const note = nullableTrimmedString(body.note);
  if (phone === undefined || note === undefined) return { ok: false };
  const sourceName = body.sourceName === undefined ? null : nullableTrimmedString(body.sourceName);
  if (sourceName === undefined || (sourceName !== null && sourceName.length > 40)) return { ok: false };

  return {
    ok: true,
    value: {
      idempotencyKey: body.idempotencyKey.trim(),
      guestName: body.guestName.trim(),
      phone,
      checkIn: body.checkIn,
      checkOut: body.checkOut,
      deposit: body.deposit,
      agreedPrice: body.agreedPrice,
      adults: body.adults,
      children: body.children,
      unitIds,
      note,
      sourceName,
    },
  };
}

export function integrationBookingPayloadHash(input: IntegrationBookingInput): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        guestName: input.guestName,
        phone: input.phone,
        checkIn: input.checkIn,
        checkOut: input.checkOut,
        deposit: input.deposit,
        agreedPrice: input.agreedPrice,
        adults: input.adults,
        children: input.children,
        unitIds: input.unitIds,
        note: input.note,
      })
    )
    .digest("hex");
}
