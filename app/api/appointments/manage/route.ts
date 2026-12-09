import { NextResponse } from "next/server";
import { getPublicClient } from "@/lib/supabase-public";
import { readJsonBody } from "@/lib/errors";
import type { AppointmentBooking } from "@/lib/types";

const NO_STORE = { "Cache-Control": "no-store" };
const REFERENCE = /^APT-[0-9]{6,}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^\d{2}:\d{2}(:\d{2})?$/;

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: NO_STORE });
}

/**
 * Look up, cancel or reschedule an appointment. The caller must know both the
 * reference and the mobile number it was booked with (checked in the database).
 */
export async function POST(request: Request) {
  const body = (await readJsonBody(request)) as Record<string, unknown>;
  const reference =
    typeof body.reference === "string" ? body.reference.trim().toUpperCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const action = body.action;

  if (!REFERENCE.test(reference) || phone.length < 7 || phone.length > 20) {
    return fail("Enter your reference number and mobile number.", 400);
  }

  const db = getPublicClient();

  try {
    if (action === "lookup") {
      const { data, error } = await db.rpc("lookup_appointment", {
        p_ref: reference,
        p_phone: phone,
      });
      if (error) throw new Error(error.message);
      if (!data) return fail("Appointment not found.", 404);
      return NextResponse.json(
        { appointment: data as AppointmentBooking },
        { headers: NO_STORE }
      );
    }

    if (action === "cancel") {
      const { data, error } = await db.rpc("cancel_own_appointment", {
        p_ref: reference,
        p_phone: phone,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json(
        { appointment: data as AppointmentBooking },
        { headers: NO_STORE }
      );
    }

    if (action === "reschedule") {
      const date = typeof body.date === "string" ? body.date : "";
      const time = typeof body.time === "string" ? body.time : "";
      if (!DATE.test(date) || !TIME.test(time)) {
        return fail("Choose a new date and time.", 400);
      }
      const { data, error } = await db.rpc("reschedule_own_appointment", {
        p_ref: reference,
        p_phone: phone,
        p_date: date,
        p_time: time,
      });
      if (error) throw new Error(error.message);
      return NextResponse.json(
        { appointment: data as AppointmentBooking },
        { headers: NO_STORE }
      );
    }

    return fail("Unknown action.", 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    // Messages raised on purpose by the database functions are safe to show.
    if (
      /could not find|no longer|already started|just taken/i.test(message)
    ) {
      return fail(message, /no longer available|just taken/i.test(message) ? 409 : 404);
    }
    console.error("Appointment manage failed:", error);
    return fail("Something went wrong. Please try again.", 500);
  }
}
