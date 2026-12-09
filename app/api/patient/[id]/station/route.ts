import { NextResponse, after } from "next/server";
import { notifyQueueChanges } from "@/lib/push";
import { errorResponse, readJsonBody } from "@/lib/errors";
import { requireRoles } from "@/lib/api-auth";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATION = /^[A-Za-z0-9][A-Za-z0-9 ._#-]{0,39}$/;

/**
 * Reception calls a patient to a station for the weight / height / blood
 * pressure check (`{ station: "Reception Station 2" }`), or cancels the call
 * (`{ station: null }`). The patient's page, sound alert, push and SMS pick
 * it up. `id` is the patient's UUID.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireRoles(["ADMIN", "RECEPTION"]);
    if (!auth.ok) return auth.response;

    const { id } = await params;
    if (!UUID.test(id)) {
      return errorResponse(new Error("Invalid patient."), 400);
    }

    const body = (await readJsonBody(request)) as { station?: unknown };
    const clearing = body.station === null;

    if (!clearing) {
      if (typeof body.station !== "string" || !STATION.test(body.station.trim())) {
        return errorResponse(new Error("Choose a valid station."), 400);
      }
    }

    const { data, error } = await auth.staff.db
      .from("patients")
      .update(
        clearing
          ? { reception_station: null, reception_called_at: null }
          : {
              reception_station: (body.station as string).trim(),
              reception_called_at: new Date().toISOString(),
            }
      )
      .eq("id", id)
      .eq("status", "PENDING_RECEPTION")
      .select("id");

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      return errorResponse(
        new Error("This patient is no longer waiting at reception."),
        409
      );
    }

    after(() => notifyQueueChanges());

    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Station call failed:", error);
    return errorResponse(new Error("Could not call the patient."));
  }
}
