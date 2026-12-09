import "server-only";
import { getPrivilegedClient } from "./supabase-privileged";

/**
 * SMS alerts via Semaphore (https://semaphore.co), a Philippine SMS gateway.
 * Env: SEMAPHORE_API_KEY (required to enable), SEMAPHORE_SENDER_NAME (optional,
 * must be an approved sender name on your account).
 */

/** How many people ahead triggers the "almost your turn" heads-up. */
export const SOON_AHEAD = 3;

/** Normalizes PH mobile numbers to 09XXXXXXXXX; returns null if not a mobile. */
export function normalizePhMobile(raw: string): string | null {
  const digits = raw.replace(/[^0-9+]/g, "");
  const m =
    digits.match(/^\+?63(9\d{9})$/) ??
    digits.match(/^0(9\d{9})$/) ??
    digits.match(/^(9\d{9})$/);
  return m ? `0${m[1]}` : null;
}

export async function sendSms(number: string, message: string): Promise<boolean> {
  const apikey = process.env.SEMAPHORE_API_KEY;
  if (!apikey) return false;

  const body = new URLSearchParams({ apikey, number, message });
  const sender = process.env.SEMAPHORE_SENDER_NAME;
  if (sender) body.set("sendername", sender);

  const res = await fetch("https://api.semaphore.co/api/v4/messages", {
    method: "POST",
    body,
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    console.error("SMS send failed:", res.status);
    return false;
  }
  return true;
}

interface SmsPatient {
  id: string;
  patient_id: string;
  status: string;
  queue_date: string | null;
  department: string | null;
  registration_datetime: string;
  contact_number: string | null;
  sms_soon_sent_at: string | null;
  sms_next_sent_at: string | null;
  sms_called_sent_at: string | null;
  reception_station: string | null;
  reception_called_at: string | null;
  sms_reception_sent_at: string | null;
}

/**
 * Texts patients called to a reception station, waiting patients "you're next"
 * and called patients "it's your turn".
 * Each text is claimed in the database before sending, so it goes out at most
 * once even if several queue changes fire at the same time. Never throws.
 */
export async function notifyQueueBySms(): Promise<void> {
  try {
    if (!process.env.SEMAPHORE_API_KEY) return;
    const db = getPrivilegedClient();

    const { data, error } = await db
      .from("patients")
      .select(
        "id, patient_id, status, queue_date, department, registration_datetime, contact_number, sms_soon_sent_at, sms_next_sent_at, sms_called_sent_at, reception_station, reception_called_at, sms_reception_sent_at"
      )
      .in("status", ["PENDING_RECEPTION", "APPROVED", "WAITING", "CALLED"])
      .not("contact_number", "is", null);

    if (error || !data) return;

    for (const p of data as SmsPatient[]) {
      const number = p.contact_number ? normalizePhMobile(p.contact_number) : null;
      if (!number) continue;

      let kind: "reception" | "called" | "next" | "soon" | null = null;
      let ahead = 0;
      if (
        p.status === "PENDING_RECEPTION" &&
        p.reception_station &&
        p.reception_called_at &&
        (!p.sms_reception_sent_at ||
          Date.parse(p.sms_reception_sent_at) < Date.parse(p.reception_called_at))
      ) {
        kind = "reception";
      } else if (p.status === "CALLED" && !p.sms_called_sent_at) {
        kind = "called";
      } else if (
        (p.status === "WAITING" || p.status === "APPROVED") &&
        (!p.sms_next_sent_at || !p.sms_soon_sent_at) &&
        !p.sms_called_sent_at &&
        p.queue_date &&
        p.department
      ) {
        const { count } = await db
          .from("patients")
          .select("id", { count: "exact", head: true })
          .eq("queue_date", p.queue_date)
          .eq("department", p.department)
          .lt("registration_datetime", p.registration_datetime)
          .in("status", ["PENDING_RECEPTION", "APPROVED", "WAITING"]);
        if (count === 0 && !p.sms_next_sent_at) {
          kind = "next";
        } else if (
          count !== null &&
          count > 0 &&
          count <= SOON_AHEAD &&
          !p.sms_soon_sent_at &&
          !p.sms_next_sent_at
        ) {
          kind = "soon";
          ahead = count;
        }
      }
      if (!kind) continue;

      const column =
        kind === "reception"
          ? "sms_reception_sent_at"
          : kind === "called"
            ? "sms_called_sent_at"
            : kind === "next"
              ? "sms_next_sent_at"
              : "sms_soon_sent_at";
      let claim = db
        .from("patients")
        .update({ [column]: new Date().toISOString() })
        .eq("id", p.id);
      // A reception call can repeat (same or another station), so it may be
      // claimed again once the previous text is older than the latest call.
      claim =
        kind === "reception"
          ? claim.or(
              `${column}.is.null,${column}.lt.${p.reception_called_at}`
            )
          : claim.is(column, null);
      const { data: claimed } = await claim.select("id");
      if (!claimed || claimed.length === 0) continue;

      const message =
        kind === "reception"
          ? `AlimaCare: Please proceed to ${p.reception_station} for your weight, height and blood pressure check. Ticket ${p.patient_id}.`
          : kind === "called"
          ? `AlimaCare: It's your turn! Please proceed now to your assigned counter or room. Ticket ${p.patient_id}.`
          : kind === "soon"
            ? `AlimaCare: Almost your turn! ${ahead} ${ahead === 1 ? "person is" : "people are"} ahead of you. Please start heading to the waiting area. Ticket ${p.patient_id}.`
            : `AlimaCare: You're next! Please get ready, you will be called shortly. Ticket ${p.patient_id}.`;

      let ok = false;
      try {
        ok = await sendSms(number, message);
      } catch (err) {
        console.error("SMS send failed:", err);
      }
      // Release the claim so a later queue change can retry.
      if (!ok) await db.from("patients").update({ [column]: null }).eq("id", p.id);
    }
  } catch (error) {
    console.error("notifyQueueBySms failed:", error);
  }
}
