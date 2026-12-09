import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sendAppointmentReminders } from "@/lib/reminders";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const given = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Sends due appointment reminders. Call it every ~15 minutes with
 * `Authorization: Bearer $CRON_SECRET` (Vercel Cron adds this header itself).
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const result = await sendAppointmentReminders();
    return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Reminder run failed:", error);
    return NextResponse.json({ error: "Reminder run failed." }, { status: 500 });
  }
}
