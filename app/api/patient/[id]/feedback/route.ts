import { NextResponse } from "next/server";
import { getPublicClient } from "@/lib/supabase-public";
import { errorResponse, readJsonBody } from "@/lib/errors";

/** One 1-5 rating (plus optional comment) after a completed visit. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = (await readJsonBody(request)) as {
      rating?: unknown;
      comment?: unknown;
    };

    const rating = body.rating;
    const comment =
      typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : null;

    if (
      typeof rating !== "number" ||
      !Number.isInteger(rating) ||
      rating < 1 ||
      rating > 5
    ) {
      return errorResponse(new Error("Choose a rating from 1 to 5."), 400);
    }

    const { data, error } = await getPublicClient().rpc("submit_feedback", {
      p_ref: id,
      p_rating: rating,
      p_comment: comment || null,
    });

    if (error) throw new Error(error.message);
    if (!data) {
      return errorResponse(
        new Error("Feedback was already sent or the visit is not complete."),
        409
      );
    }

    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Feedback failed:", error);
    return errorResponse(new Error("Could not send feedback."));
  }
}
