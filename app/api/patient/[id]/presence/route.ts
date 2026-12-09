import { NextResponse } from "next/server";
import { getPublicClient } from "@/lib/supabase-public";
import { errorResponse, readJsonBody } from "@/lib/errors";

/** "I'm here" / "running late" / "I'm ready" signal from the patient's own ticket page. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as { signal?: unknown };

    if (
      body.signal !== "ARRIVED" &&
      body.signal !== "RUNNING_LATE" &&
      body.signal !== "READY"
    ) {
      return errorResponse(new Error("Invalid signal."), 400);
    }

    const { data, error } = await getPublicClient().rpc("set_ticket_presence", {
      p_ref: id,
      p_signal: body.signal,
    });

    if (error) throw new Error(error.message);
    if (!data) return errorResponse(new Error("Ticket not active."), 409);

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Presence signal failed:", error);
    return errorResponse(new Error("Could not send the signal."));
  }
}
