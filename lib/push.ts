import "server-only";
import webpush from "web-push";
import { getPrivilegedClient } from "./supabase-privileged";

const FINISHED = ["COMPLETED", "CANCELLED", "NO_SHOW", "ARCHIVED"];

interface SubRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  sent_next: boolean;
  sent_called: boolean;
  patients: {
    id: string;
    patient_id: string;
    status: string;
    queue_date: string | null;
    department: string | null;
    registration_datetime: string;
  } | null;
}

let configured = false;

function configure(): boolean {
  if (configured) return true;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return false;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT ?? "mailto:admin@alimacare.example",
    pub,
    priv
  );
  configured = true;
  return true;
}

/**
 * Sends "you're next" / "it's your turn" push notifications to every patient
 * whose situation changed, and removes subscriptions of finished visits so
 * background alerts end automatically. Safe to call after any queue change;
 * each alert is sent at most once per subscription. Never throws.
 */
export async function notifyQueueChanges(): Promise<void> {
  try {
    if (!configure()) return;
    const db = getPrivilegedClient();

    const { data, error } = await db
      .from("push_subscriptions")
      .select(
        "id, endpoint, p256dh, auth, sent_next, sent_called, patients!inner(id, patient_id, status, queue_date, department, registration_datetime)"
      );

    if (error || !data) return;

    for (const sub of data as unknown as SubRow[]) {
      const p = sub.patients;

      if (!p || FINISHED.includes(p.status)) {
        await db.from("push_subscriptions").delete().eq("id", sub.id);
        continue;
      }

      let kind: "called" | "next" | null = null;

      if (p.status === "CALLED" && !sub.sent_called) {
        kind = "called";
      } else if (p.status === "WAITING" && !sub.sent_next && !sub.sent_called) {
        if (p.queue_date && p.department) {
          const { count } = await db
            .from("patients")
            .select("id", { count: "exact", head: true })
            .eq("queue_date", p.queue_date)
            .eq("department", p.department)
            .lt("registration_datetime", p.registration_datetime)
            .in("status", ["PENDING_RECEPTION", "APPROVED", "WAITING"]);
          if (count === 0) kind = "next";
        }
      }

      if (!kind) continue;

      const payload = JSON.stringify({
        title: kind === "called" ? "It's your turn!" : "You're next!",
        body:
          kind === "called"
            ? "Please proceed now to your assigned counter or room."
            : "Please get ready. You will be called shortly.",
        tag: `alimacare-${p.id}`,
        kind,
        url: `/patient/${encodeURIComponent(p.id)}`,
      });

      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          { TTL: 1800, urgency: "high" }
        );
        await db
          .from("push_subscriptions")
          .update(kind === "called" ? { sent_called: true } : { sent_next: true })
          .eq("id", sub.id);
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await db.from("push_subscriptions").delete().eq("id", sub.id);
        } else {
          console.error("Push send failed:", status ?? err);
        }
      }
    }
  } catch (error) {
    console.error("notifyQueueChanges failed:", error);
  }
}
