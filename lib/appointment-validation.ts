import { parseCreatePatientInput } from "./validation";
import type { AppointmentInput } from "./types";

const MAX_DAYS_AHEAD = 7;

function todayManila(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day + days));

  return value.toISOString().slice(0, 10);
}

function parseDate(value: unknown): string {
  const text = String(value ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error("Choose a valid appointment date.");
  }

  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Choose a valid appointment date.");
  }

  const today = todayManila();

  if (text < today) {
    throw new Error("Appointment date cannot be in the past.");
  }

  if (text > addDays(today, MAX_DAYS_AHEAD - 1)) {
    throw new Error(
      `Appointments can be booked up to ${MAX_DAYS_AHEAD} days ahead.`
    );
  }

  return text;
}

function parseTime(value: unknown): string {
  const text = String(value ?? "").trim().slice(0, 5);

  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(text)) {
    throw new Error("Choose a valid appointment time.");
  }

  return `${text}:00`;
}

export function parseAppointmentInput(
  body: Record<string, unknown>
): AppointmentInput {
  const doctorId = String(body.doctorId ?? "").trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      doctorId
    )
  ) {
    throw new Error("Choose a doctor.");
  }

  if (
    body.intake === null ||
    typeof body.intake !== "object" ||
    Array.isArray(body.intake)
  ) {
    throw new Error("Please complete the appointment form.");
  }

  // Same validation as the walk-in intake, so both forms accept the same data.
  const intake = parseCreatePatientInput(body.intake as Record<string, unknown>);

  if (intake.visitPurpose === "emergency") {
    throw new Error(
      "Appointments are only for consultations or diagnostics. For emergencies, please use walk-in intake."
    );
  }

  return {
    doctorId,
    date: parseDate(body.date),
    time: parseTime(body.time),
    intake,
  };
}
