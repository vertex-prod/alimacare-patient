import { NextResponse } from "next/server";

import { listAppointmentSlots } from "@/lib/appointments";

const NO_STORE = { "Cache-Control": "no-store" };
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const doctorId = new URL(request.url).searchParams.get("doctorId")?.trim();

  if (!doctorId || !UUID.test(doctorId)) {
    return NextResponse.json(
      { error: "Choose a valid doctor." },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const slots = await listAppointmentSlots(doctorId);

    return NextResponse.json({ slots }, { headers: NO_STORE });
  } catch (error) {
    console.error("Appointment slot lookup failed:", error);

    return NextResponse.json(
      { error: "Could not load available times. Please try again." },
      { status: 500, headers: NO_STORE }
    );
  }
}
