import { NextResponse } from "next/server";

import { createAppointment } from "@/lib/appointments";
import { parseAppointmentInput } from "@/lib/appointment-validation";
import { readJsonBody } from "@/lib/errors";

const NO_STORE = { "Cache-Control": "no-store" };

function bookingError(error: unknown, context: string): NextResponse {
  const message = error instanceof Error ? error.message : "";

  if (/no longer available|just taken/i.test(message)) {
    return NextResponse.json({ error: message }, { status: 409, headers: NO_STORE });
  }

  if (/required|invalid|valid contact|consent/i.test(message)) {
    return NextResponse.json({ error: message }, { status: 400, headers: NO_STORE });
  }

  console.error(context, error);

  return NextResponse.json(
    { error: "Could not book the appointment. Please try again." },
    { status: 500, headers: NO_STORE }
  );
}

export async function POST(request: Request) {
  let input: ReturnType<typeof parseAppointmentInput>;

  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    input = parseAppointmentInput(body);
  } catch (error) {
    return bookingError(error, "Appointment validation failed:");
  }

  try {
    const appointment = await createAppointment(input);

    return NextResponse.json(
      { appointment },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    return bookingError(error, "Appointment booking failed:");
  }
}
