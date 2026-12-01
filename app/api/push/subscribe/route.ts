import { NextResponse } from "next/server";
import { errorResponse, readJsonBody } from "@/lib/errors";
import { getPublicClient } from "@/lib/supabase-public";

export async function POST(request: Request) {
  try {
    const body = (await readJsonBody(request)) as {
      patientId?: unknown;
      subscription?: {
        endpoint?: unknown;
        keys?: { p256dh?: unknown; auth?: unknown };
      };
    };

    const endpoint = body.subscription?.endpoint;
    const p256dh = body.subscription?.keys?.p256dh;
    const auth = body.subscription?.keys?.auth;

    if (
      typeof body.patientId !== "string" ||
      typeof endpoint !== "string" ||
      typeof p256dh !== "string" ||
      typeof auth !== "string" ||
      !endpoint.startsWith("https://") ||
      endpoint.length > 1000 ||
      p256dh.length > 200 ||
      auth.length > 100
    ) {
      return errorResponse(new Error("Invalid subscription."), 400);
    }

    const { data, error } = await getPublicClient().rpc(
      "save_push_subscription",
      {
        p_ref: body.patientId,
        p_endpoint: endpoint,
        p_p256dh: p256dh,
        p_auth: auth,
      }
    );

    if (error) throw new Error(error.message);
    if (!data) return errorResponse(new Error("Ticket not found."), 404);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Push subscribe failed:", error);
    return errorResponse(new Error("Could not enable notifications."));
  }
}
