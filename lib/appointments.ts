import { getPublicClient } from "./supabase-public";
import type {
  AppointmentBooking,
  AppointmentDoctor,
  AppointmentInput,
  AppointmentSlot,
} from "./types";

interface DoctorRow {
  id: string;
  full_name: string;
  specialty: string;
  department: string;
  room: string | null;
}

interface SlotRow {
  slot_date: string;
  slot_start: string;
  slot_end: string;
}

interface BookingRow {
  id: string;
  reference: string;
  fullName: string;
  doctorId: string;
  doctorName: string;
  department: string;
  room: string | null;
  date: string;
  time: string;
  status: AppointmentBooking["status"];
  priorityLane: AppointmentBooking["priorityLane"];
  paymentType: AppointmentBooking["paymentType"];
  createdAt: string;
}

export async function listAppointmentDoctors(): Promise<AppointmentDoctor[]> {
  const { data, error } = await getPublicClient().rpc("appointment_doctors");

  if (error) throw new Error(error.message);

  return ((data ?? []) as DoctorRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    specialty: row.specialty,
    department: row.department,
    room: row.room ?? undefined,
  }));
}

export async function listAppointmentSlots(
  doctorId: string
): Promise<AppointmentSlot[]> {
  const { data, error } = await getPublicClient().rpc("appointment_slots", {
    p_doctor_id: doctorId,
    p_days: 7,
  });

  if (error) throw new Error(error.message);

  // Overlapping schedule rows can yield the same slot twice; keep one.
  const seen = new Set<string>();
  const slots: AppointmentSlot[] = [];

  for (const row of (data ?? []) as SlotRow[]) {
    const key = `${row.slot_date}|${row.slot_start}`;

    if (seen.has(key)) continue;
    seen.add(key);

    slots.push({
      date: row.slot_date,
      start: row.slot_start,
      end: row.slot_end,
    });
  }

  return slots.sort((a, b) =>
    a.date === b.date
      ? a.start.localeCompare(b.start)
      : a.date.localeCompare(b.date)
  );
}

export async function createAppointment(
  input: AppointmentInput
): Promise<AppointmentBooking> {
  const { data, error } = await getPublicClient().rpc("book_appointment", {
    p: {
      doctorId: input.doctorId,
      date: input.date,
      time: input.time,
      intake: input.intake,
    },
  });

  if (error) throw new Error(error.message);

  const row = data as BookingRow;

  return {
    id: row.id,
    reference: row.reference,
    fullName: row.fullName,
    doctorId: row.doctorId,
    doctorName: row.doctorName,
    department: row.department,
    room: row.room ?? undefined,
    date: row.date,
    time: row.time,
    status: row.status,
    priorityLane: row.priorityLane ?? undefined,
    paymentType: row.paymentType ?? undefined,
    createdAt: row.createdAt,
  };
}
