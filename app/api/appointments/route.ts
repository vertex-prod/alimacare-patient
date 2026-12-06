import { NextResponse } from "next/server";

import { createAppointment } from "@/lib/appointments";
import { parseAppointmentInput } from "@/lib/appointment-validation";
import { readJsonBody } from "@/lib/errors";

const NO_STORE = { "Cache-Control": "no-store" };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : "Invalid appointment request.";
}

export async function POST(request: Request) {
  let input: ReturnType<typeof parseAppointmentInput>;

  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    input = parseAppointmentInput(body);
  } catch (error) {
    // Every validation failure is caused by the submitted form.
    return NextResponse.json(
      { error: messageOf(error) },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const appointment = await createAppointment(input);

    return NextResponse.json(
      { appointment },
      { status: 201, headers: NO_STORE }
    );
  } catch (error) {
    const message = messageOf(error);

    if (/no longer available|just taken/i.test(message)) {
      return NextResponse.json(
        { error: message },
        { status: 409, headers: NO_STORE }
      );
    }

    console.error("Appointment booking failed:", error);

    return NextResponse.json(
      { error: "Could not book the appointment. Please try again." },
      { status: 500, headers: NO_STORE }
    );
  }
}
