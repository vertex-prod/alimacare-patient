import { NextResponse } from "next/server";
import { requireRoles } from "@/lib/api-auth";

/** Average visit rating per department for staff (RLS limits who can read). */
export async function GET() {
  const auth = await requireRoles(["ADMIN", "RECEPTION", "DOCTOR"]);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.staff.db
    .from("visit_feedback")
    .select("department, rating, comment, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    return NextResponse.json({ error: "Could not load feedback." }, { status: 500 });
  }

  const byDept = new Map<string, { sum: number; count: number }>();
  let sum = 0;
  for (const row of data ?? []) {
    const key = (row.department as string | null) ?? "—";
    const entry = byDept.get(key) ?? { sum: 0, count: 0 };
    entry.sum += row.rating as number;
    entry.count += 1;
    byDept.set(key, entry);
    sum += row.rating as number;
  }

  const total = data?.length ?? 0;

  return NextResponse.json(
    {
      total,
      average: total ? Math.round((sum / total) * 10) / 10 : null,
      departments: [...byDept.entries()].map(([department, v]) => ({
        department,
        count: v.count,
        average: Math.round((v.sum / v.count) * 10) / 10,
      })),
      recentComments: (data ?? [])
        .filter((r) => r.comment)
        .slice(0, 5)
        .map((r) => ({
          rating: r.rating as number,
          comment: r.comment as string,
          createdAt: r.created_at as string,
        })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
