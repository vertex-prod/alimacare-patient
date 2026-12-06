import { NextResponse } from "next/server";

import { listAppointmentDoctors } from "@/lib/appointments";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  try {
    const doctors = await listAppointmentDoctors();

    return NextResponse.json({ doctors }, { headers: NO_STORE });
  } catch (error) {
    console.error("Appointment doctor list failed:", error);

    return NextResponse.json(
      { error: "Could not load the doctor list. Please try again." },
      { status: 500, headers: NO_STORE }
    );
  }
}
