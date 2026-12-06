import { normalizePhContact } from "./input-rules";
import type { AppointmentInput } from "./types";

const SEX_VALUES = ["Male", "Female", "Other"] as const;
const MAX_DAYS_AHEAD = 7;

function requiredString(
  value: unknown,
  label: string,
  maxLength: number
): string {
  const text = String(value ?? "").trim();

  if (!text) throw new Error(`${label} is required.`);
  if (text.length > maxLength) {
    throw new Error(`${label} must be ${maxLength} characters or fewer.`);
  }

  return text;
}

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

function parseDob(value: unknown): string {
  const text = String(value ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error("Date of birth must use the YYYY-MM-DD format.");
  }

  const [year, month, day] = text.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error("Date of birth is not a valid date.");
  }

  if (date.getTime() > Date.now()) {
    throw new Error("Date of birth cannot be in the future.");
  }

  return text;
}

function parseSex(value: unknown): AppointmentInput["sex"] {
  const text = String(value ?? "").trim();

  if (!SEX_VALUES.includes(text as (typeof SEX_VALUES)[number])) {
    throw new Error("Invalid sex.");
  }

  return text as AppointmentInput["sex"];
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

  const contact = normalizePhContact(String(body.contactNumber ?? "").trim());

  if (!contact) {
    throw new Error(
      "Enter a valid Philippine contact number (mobile 09171234567 or landline 0331234567)."
    );
  }

  if (body.consentGiven !== true) {
    throw new Error("Please accept the data privacy consent.");
  }

  return {
    doctorId,
    date: parseDate(body.date),
    time: parseTime(body.time),
    fullName: requiredString(body.fullName, "Full name", 120),
    dob: parseDob(body.dob),
    sex: parseSex(body.sex),
    contactNumber: contact,
    reason: requiredString(body.reason, "Reason for visit", 500),
    consentGiven: true,
  };
}
