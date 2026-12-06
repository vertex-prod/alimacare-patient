"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Search,
  Stethoscope,
} from "lucide-react";

import type {
  AppointmentBooking,
  AppointmentDoctor,
  AppointmentSlot,
  CreatePatientInput,
} from "@/lib/types";

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm transition placeholder:text-gray-400 focus:border-medical-blue focus:outline-none focus:ring-4 focus:ring-medical-blue/10 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500";

function formatDayParts(date: string) {
  const value = new Date(`${date}T00:00:00+08:00`);

  return {
    weekday: new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      weekday: "short",
    }).format(value),
    day: new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      day: "numeric",
    }).format(value),
    month: new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
    }).format(value),
    full: new Intl.DateTimeFormat("en-PH", {
      timeZone: "Asia/Manila",
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(value),
  };
}

function formatSlotTime(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  const value = new Date(Date.UTC(2000, 0, 1, hour, minute));

  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}

export function AppointmentSchedule({
  intake,
  onBack,
  onBooked,
}: {
  intake: CreatePatientInput;
  onBack: () => void;
  onBooked: (booking: AppointmentBooking) => void;
}) {
  const [view, setView] = useState<"doctor" | "time">("doctor");
  const [doctors, setDoctors] = useState<AppointmentDoctor[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [doctor, setDoctor] = useState<AppointmentDoctor | null>(null);

  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const response = await fetch("/api/appointments/doctors", {
          cache: "no-store",
        });
        const payload = (await response.json().catch(() => ({}))) as {
          doctors?: AppointmentDoctor[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Could not load doctors.");
        }

        if (active) setDoctors(payload.doctors ?? []);
      } catch (caught) {
        if (active) {
          setDoctorsError(
            caught instanceof Error
              ? caught.message
              : "Could not load doctors."
          );
        }
      } finally {
        if (active) setDoctorsLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!doctor) return;

    let active = true;

    const load = async () => {
      setSlotsLoading(true);
      setSlotsError(null);
      setSlots([]);
      setSelectedDate(null);
      setSelectedTime(null);

      try {
        const response = await fetch(
          `/api/appointments/slots?doctorId=${encodeURIComponent(doctor.id)}`,
          { cache: "no-store" }
        );
        const payload = (await response.json().catch(() => ({}))) as {
          slots?: AppointmentSlot[];
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Could not load available times.");
        }

        if (!active) return;

        const next = payload.slots ?? [];
        setSlots(next);
        setSelectedDate(next[0]?.date ?? null);
      } catch (caught) {
        if (active) {
          setSlotsError(
            caught instanceof Error
              ? caught.message
              : "Could not load available times."
          );
        }
      } finally {
        if (active) setSlotsLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [doctor]);

  const filteredDoctors = useMemo(() => {
    const q = query.trim().toLowerCase();

    if (!q) return doctors;

    return doctors.filter((item) =>
      [item.fullName, item.specialty, item.department, item.room ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [doctors, query]);

  const days = useMemo(
    () => Array.from(new Set(slots.map((slot) => slot.date))).sort(),
    [slots]
  );

  const daySlots = useMemo(
    () => slots.filter((slot) => slot.date === selectedDate),
    [slots, selectedDate]
  );

  const selectedDayLabel = selectedDate ? formatDayParts(selectedDate).full : "";

  const book = async () => {
    if (!doctor || !selectedDate || !selectedTime) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: doctor.id,
          date: selectedDate,
          time: selectedTime.slice(0, 5),
          intake,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        appointment?: AppointmentBooking;
        error?: string;
      };

      if (!response.ok || !payload.appointment) {
        throw new Error(payload.error ?? "Could not book the appointment.");
      }

      onBooked(payload.appointment);
    } catch (caught) {
      setSubmitError(
        caught instanceof Error
          ? caught.message
          : "Could not book the appointment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const backToForm = () => {
    setSubmitError(null);
    onBack();
  };

  if (view === "doctor") {
    return (
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
              Step 3 of 3
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
              Choose your doctor
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {intake.fullName} · Pick a doctor to see their open 30-minute
              slots for the next 7 days.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-green-light px-3 py-1 text-xs font-semibold text-soft-green-dark">
            <CalendarDays className="h-3.5 w-3.5" />
            Scheduling
          </span>
        </div>

        <button
          type="button"
          onClick={backToForm}
          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-gray-500 transition hover:text-gray-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Change answers
        </button>

        <div className="relative mt-6">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by doctor, specialty, or department"
            aria-label="Search doctors"
            className={`${inputClass} pl-10`}
          />
        </div>

        {doctorsLoading ? (
          <p className="mt-6 flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading doctors…
          </p>
        ) : doctorsError ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark"
          >
            {doctorsError}
          </p>
        ) : filteredDoctors.length === 0 ? (
          <p className="mt-6 rounded-xl bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
            No doctor matches that search.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {filteredDoctors.map((item) => {
              const selected = doctor?.id === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDoctor(item)}
                  aria-pressed={selected}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-medical-blue bg-medical-blue-light/30 ring-1 ring-medical-blue"
                      : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      selected
                        ? "bg-medical-blue-light text-medical-blue-dark"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    <Stethoscope className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-gray-900">
                      {item.fullName}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500">
                      {item.specialty} · {item.department}
                    </span>
                    {item.room ? (
                      <span className="mt-1 flex items-center gap-1 text-xs text-gray-400">
                        <MapPin className="h-3 w-3" />
                        {item.room}
                      </span>
                    ) : null}
                  </span>
                  <CheckCircle2
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      selected ? "text-medical-blue" : "text-transparent"
                    }`}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setSubmitError(null);
            setView("time");
          }}
          disabled={!doctor}
          className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Continue
          <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </button>

        <p className="mt-4 text-center text-xs leading-5 text-gray-400">
          For a life-threatening emergency, go straight to ER triage. Do not
          wait for an appointment.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
            Step 3 of 3
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Choose a date and time
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            {doctor ? `${doctor.fullName} · ${doctor.department}` : ""}
            {doctor?.room ? ` · ${doctor.room}` : ""}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-green-light px-3 py-1 text-xs font-semibold text-soft-green-dark">
          <CalendarDays className="h-3.5 w-3.5" />
          Scheduling
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          setSubmitError(null);
          setView("doctor");
        }}
        className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-gray-500 transition hover:text-gray-900"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Choose another doctor
      </button>

      {slotsLoading ? (
        <p className="mt-6 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading available times…
        </p>
      ) : slotsError ? (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark"
        >
          {slotsError}
        </p>
      ) : days.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-gray-200 bg-gray-50 px-4 py-8 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-gray-300" />
          <p className="mt-2 text-sm font-semibold text-gray-700">
            No open slots in the next 7 days
          </p>
          <p className="mt-1 text-sm text-gray-500">
            Please choose another doctor or use the walk-in intake.
          </p>
        </div>
      ) : (
        <>
          <div
            role="tablist"
            aria-label="Appointment dates"
            className="mt-6 flex gap-2 overflow-x-auto pb-1"
          >
            {days.map((date) => {
              const parts = formatDayParts(date);
              const active = selectedDate === date;

              return (
                <button
                  key={date}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedDate(date);
                    setSelectedTime(null);
                  }}
                  className={`min-w-[5.25rem] shrink-0 rounded-2xl border px-3 py-2.5 text-center transition ${
                    active
                      ? "border-medical-blue bg-medical-blue text-white shadow-md shadow-medical-blue/20"
                      : "border-gray-200 bg-white text-gray-700 hover:border-medical-blue/40 hover:bg-medical-blue-light/20"
                  }`}
                >
                  <span
                    className={`block text-[11px] font-semibold uppercase tracking-wide ${
                      active ? "text-white/75" : "text-gray-400"
                    }`}
                  >
                    {parts.weekday}
                  </span>
                  <span className="mt-0.5 block text-lg font-bold leading-6">
                    {parts.day}
                  </span>
                  <span
                    className={`block text-[11px] font-medium ${
                      active ? "text-white/75" : "text-gray-400"
                    }`}
                  >
                    {parts.month}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-800">
              <Clock3 className="h-4 w-4 text-medical-blue" />
              {selectedDayLabel}
            </p>

            {daySlots.length === 0 ? (
              <p className="mt-3 rounded-xl bg-gray-50 px-4 py-5 text-sm text-gray-500">
                No open times on this date. Choose another date.
              </p>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {daySlots.map((slot) => {
                  const active = selectedTime === slot.start;

                  return (
                    <button
                      key={`${slot.date}-${slot.start}`}
                      type="button"
                      onClick={() => setSelectedTime(slot.start)}
                      aria-pressed={active}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                        active
                          ? "border-medical-blue bg-medical-blue text-white shadow-sm"
                          : "border-gray-200 bg-white text-gray-700 hover:border-medical-blue/40 hover:bg-medical-blue-light/20"
                      }`}
                    >
                      {formatSlotTime(slot.start)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}

      {submitError ? (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark"
        >
          {submitError}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void book()}
        disabled={!selectedDate || !selectedTime || submitting}
        className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Booking…
          </>
        ) : (
          <>
            Confirm appointment
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </>
        )}
      </button>

      <p className="mt-4 text-center text-xs leading-5 text-gray-400">
        One appointment per slot. If you cannot make it, call reception so the
        slot can be released.
      </p>
    </div>
  );
}
