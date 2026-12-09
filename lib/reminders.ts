import "server-only";
import { getPrivilegedClient } from "./supabase-privileged";
import { normalizePhMobile, sendSms } from "./sms";

const HOUR_MS = 60 * 60 * 1000;
/** A little over an hour so a 15-minute scheduler never skips the window. */
const HOUR_WINDOW_MS = HOUR_MS + 5 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

interface Row {
  id: string;
  reference: string;
  doctor_name: string;
  contact_number: string;
  scheduled_date: string;
  scheduled_time: string;
  created_at: string;
  reminder_day_sent_at: string | null;
  reminder_hour_sent_at: string | null;
}

function timeLabel(time: string): string {
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}

function dateLabel(date: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(`${date}T00:00:00+08:00`));
}

/**
 * Texts a reminder about a day before and about an hour before each booked
 * appointment. Each reminder is claimed in the database before sending so it
 * goes out once even if the scheduler overlaps. Run it every ~15 minutes.
 */
export async function sendAppointmentReminders(): Promise<{
  checked: number;
  sent: number;
}> {
  if (!process.env.SEMAPHORE_API_KEY) return { checked: 0, sent: 0 };

  const db = getPrivilegedClient();
  const now = Date.now();
  const manilaToday = new Date(now + 8 * HOUR_MS).toISOString().slice(0, 10);
  const manilaLimit = new Date(now + 8 * HOUR_MS + 2 * DAY_MS)
    .toISOString()
    .slice(0, 10);

  const { data, error } = await db
    .from("appointments")
    .select(
      "id, reference, doctor_name, contact_number, scheduled_date, scheduled_time, created_at, reminder_day_sent_at, reminder_hour_sent_at"
    )
    .in("status", ["BOOKED", "CONFIRMED"])
    .gte("scheduled_date", manilaToday)
    .lte("scheduled_date", manilaLimit);

  if (error || !data) {
    console.error("Reminder query failed:", error?.message);
    return { checked: 0, sent: 0 };
  }

  const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  let sent = 0;

  for (const row of data as Row[]) {
    const number = normalizePhMobile(row.contact_number);
    if (!number) continue;

    const start = Date.parse(`${row.scheduled_date}T${row.scheduled_time}+08:00`);
    const until = start - now;
    if (Number.isNaN(start) || until <= 0) continue;

    let kind: "hour" | "day" | null = null;
    if (until <= HOUR_WINDOW_MS) {
      if (!row.reminder_hour_sent_at) kind = "hour";
    } else if (until <= DAY_MS) {
      // Skip the day-before text when the booking itself was made less than a
      // day ahead: the patient already knows.
      if (!row.reminder_day_sent_at && Date.parse(row.created_at) < start - DAY_MS) {
        kind = "day";
      }
    }
    if (!kind) continue;

    const column = kind === "hour" ? "reminder_hour_sent_at" : "reminder_day_sent_at";
    const { data: claimed } = await db
      .from("appointments")
      .update({ [column]: new Date().toISOString() })
      .eq("id", row.id)
      .is(column, null)
      .select("id");
    if (!claimed || claimed.length === 0) continue;

    const when = `${dateLabel(row.scheduled_date)} at ${timeLabel(row.scheduled_time)}`;
    const manage = site
      ? ` Change or cancel: ${site}/appointment/manage?ref=${row.reference}`
      : "";
    const message =
      kind === "hour"
        ? `AlimaCare: Your appointment with ${row.doctor_name} starts in about 1 hour (${timeLabel(row.scheduled_time)}). Please arrive 15 minutes early. Ref ${row.reference}.`
        : `AlimaCare: Reminder - your appointment with ${row.doctor_name} is on ${when}. Ref ${row.reference}.${manage}`;

    let ok = false;
    try {
      ok = await sendSms(number, message);
    } catch (err) {
      console.error("Reminder SMS failed:", err);
    }
    if (ok) {
      sent += 1;
    } else {
      await db.from("appointments").update({ [column]: null }).eq("id", row.id);
    }
  }

  return { checked: data.length, sent };
}
