import { NextResponse } from "next/server";

import { recommendDoctorForAppointment } from "@/lib/ai/DoctorRecommendation";
import { listAppointmentDoctors } from "@/lib/appointments";
import { readJsonBody } from "@/lib/errors";
import { parseCreatePatientInput } from "@/lib/validation";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Suggests a bookable doctor for the appointment flow. The intake is validated
 * with the same rules as walk-in registration, but only clinical fields are
 * sent to the model. This endpoint never books or stores anything.
 */
export async function POST(request: Request) {
  let intake: ReturnType<typeof parseCreatePatientInput>;

  try {
    const body = (await readJsonBody(request)) as Record<string, unknown>;
    intake = parseCreatePatientInput(
      (body.intake ?? {}) as Record<string, unknown>
    );
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Please complete the appointment form.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  if (intake.visitPurpose === "emergency") {
    return NextResponse.json(
      {
        error:
          "Appointments are only for consultations or diagnostics. For emergencies, please use walk-in intake.",
      },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const doctors = await listAppointmentDoctors();
    const recommendation = await recommendDoctorForAppointment(intake, doctors);

    return NextResponse.json(recommendation, { headers: NO_STORE });
  } catch (error) {
    console.error("Appointment doctor recommendation failed:", error);

    return NextResponse.json(
      { error: "Could not prepare a doctor suggestion. Please choose a doctor." },
      { status: 500, headers: NO_STORE }
    );
  }
}
