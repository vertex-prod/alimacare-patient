import { NextResponse, after } from "next/server";
import { notifyQueueChanges } from "@/lib/push";
import { getPublicClient } from "@/lib/supabase-public";
import { errorResponse } from "@/lib/errors";

/**
 * The patient cancels their own ticket from the status page. The ticket UUID in
 * the page URL is the credential; the database function only cancels tickets
 * that have not been called yet.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { data, error } = await getPublicClient().rpc("cancel_ticket", {
      p_ref: id,
    });

    if (error) throw new Error(error.message);
    if (!data) {
      return NextResponse.json(
        { error: "This visit can no longer be cancelled." },
        { status: 409 }
      );
    }

    // Everyone behind this patient moves up, so refresh their alerts.
    after(() => notifyQueueChanges());

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Ticket cancel failed:", error);
    return errorResponse(new Error("Could not cancel this visit."));
  }
}
