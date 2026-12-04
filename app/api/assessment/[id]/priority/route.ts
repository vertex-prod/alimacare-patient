import { after } from "next/server";
import { notifyQueueChanges } from "@/lib/push";
import { runStaffAction } from "@/lib/ai/route-helpers";
import { verifyPriority } from "@/lib/ai/StaffActions";

// `id` here is the assessment id. Body: { decision: "verify" | "downgrade", note? }
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const response = await runStaffAction(
    request,
    params,
    ["ADMIN", "RECEPTION"],
    (id, staff, body) => verifyPriority(id, staff, body)
  );

  if (response.ok) after(() => notifyQueueChanges());

  return response;
}
