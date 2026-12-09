import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { notifyQueueChanges } from "@/lib/push";

function authorized(request: Request): boolean {
  const secret = process.env.NOTIFY_SECRET;
  if (!secret) return false;

  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);

  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Called by the admin app after it changes the queue (calls a patient to a
 * station, approves, calls to a doctor). Sends any push/SMS alerts that are
 * now due. Needs `Authorization: Bearer $NOTIFY_SECRET`.
 */
export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  await notifyQueueChanges();

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
