"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react";

import type { DoctorSuggestion } from "@/lib/ai/DoctorRecommendation";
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

const SLOT_PERIODS = [
  { label: "Morning", range: "7:00 AM – 12:00 PM", from: 0, to: 12 },
  { label: "Afternoon", range: "12:00 PM – 5:00 PM", from: 12, to: 17 },
  { label: "Evening", range: "5:00 PM onwards", from: 17, to: 24 },
];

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
  const [suggestion, setSuggestion] = useState<DoctorSuggestion | null>(null);
  const [suggestionWarning, setSuggestionWarning] = useState<string | null>(null);
  const [suggestionLoading, setSuggestionLoading] = useState(true);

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
    let active = true;

    const load = async () => {
      try {
        const response = await fetch("/api/appointments/recommendation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ intake }),
        });
        const payload = (await response.json().catch(() => ({}))) as {
          suggestion?: DoctorSuggestion | null;
          warning?: string | null;
          error?: string;
        };

        if (!response.ok) {
          throw new Error(payload.error ?? "Could not prepare a suggestion.");
        }

        if (!active) return;

        const next = payload.suggestion ?? null;
        setSuggestion(next);
        setSuggestionWarning(payload.warning ?? null);

        if (next) {
          // Preselect the suggestion without overwriting a doctor the patient
          // already picked. They can still choose anyone else on the list.
          setDoctor((current) =>
            current ?? {
              id: next.doctorId,
              fullName: next.doctorName,
              specialty: next.specialty,
              department: next.department,
              room: next.room,
            }
          );
        }
      } catch {
        // A suggestion is optional: the patient can still choose a doctor.
        if (active) {
          setSuggestion(null);
          setSuggestionWarning(null);
        }
      } finally {
        if (active) setSuggestionLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [intake]);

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

  const pickSuggestion = () => {
    if (!suggestion) return;

    setDoctor(
      doctors.find((item) => item.id === suggestion.doctorId) ?? {
        id: suggestion.doctorId,
        fullName: suggestion.doctorName,
        specialty: suggestion.specialty,
        department: suggestion.department,
        room: suggestion.room,
      }
    );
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
              {intake.fullName} · We&apos;ll suggest a doctor from your answers,
              then show their open 30-minute slots for the next 7 days. You can
              still choose anyone.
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

        {suggestionWarning ? (
          <div
            role="alert"
            className="mt-5 flex gap-3 rounded-2xl border border-red/25 bg-red-light/70 p-4 text-sm text-red-dark"
          >
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">This may need emergency care</p>
              <p className="mt-1 leading-6">{suggestionWarning}</p>
              <Link
                href="/patient"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 transition hover:text-red"
              >
                Use walk-in intake instead →
              </Link>
            </div>
          </div>
        ) : suggestionLoading ? (
          <div
            role="status"
            aria-live="polite"
            className="mt-5 flex items-center gap-3 rounded-2xl border border-medical-blue/20 bg-medical-blue-light/40 px-4 py-3.5 text-sm text-medical-blue-dark"
          >
            <Loader2 className="h-4 w-4 animate-spin" />
            Checking which doctor best fits your concern…
          </div>
        ) : suggestion ? (
          <div
            aria-live="polite"
            className="mt-5 rounded-2xl border border-medical-blue/25 bg-medical-blue-light/35 p-4 sm:p-5"
          >
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-medical-blue text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-medical-blue-dark">
                    Suggested for you
                  </p>
                </div>
                <p className="mt-1 text-base font-semibold text-gray-900">
                  {suggestion.doctorName}
                </p>
                <p className="text-xs text-gray-500">
                  {suggestion.specialty} · {suggestion.department}
                  {suggestion.room ? ` · ${suggestion.room}` : ""}
                </p>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  {suggestion.reason}
                </p>
                <p className="mt-1 text-[11px] text-gray-400">
                  This is a scheduling suggestion, not a diagnosis.
                </p>
                <div className="mt-3">
                  {doctor?.id === suggestion.doctorId ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-soft-green-dark">
                      <CheckCircle2 className="h-4 w-4" />
                      Selected — you can still choose another doctor below.
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={pickSuggestion}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-medical-blue px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2"
                    >
                      <Stethoscope className="h-3.5 w-3.5" />
                      Choose this doctor
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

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
              const suggested = suggestion?.doctorId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDoctor(item)}
                  aria-pressed={selected}
                  className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                    selected
                      ? "border-medical-blue bg-medical-blue-light/30 ring-1 ring-medical-blue"
                      : suggested
                        ? "border-medical-blue/40 bg-medical-blue-light/20 ring-1 ring-medical-blue/20 hover:border-medical-blue/60"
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
                    {suggested ? (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-medical-blue-light px-2 py-0.5 text-[10px] font-semibold text-medical-blue-dark">
                        <Sparkles className="h-3 w-3" />
                        Suggested
                      </span>
                    ) : null}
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
              <div className="mt-3 space-y-4">
                {SLOT_PERIODS.map((period) => {
                  const periodSlots = daySlots.filter((slot) => {
                    const hour = Number(slot.start.split(":")[0]);
                    return hour >= period.from && hour < period.to;
                  });

                  if (periodSlots.length === 0) return null;

                  return (
                    <div key={period.label}>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-gray-500">
                        {period.label}{" "}
                        <span className="font-normal normal-case tracking-normal text-gray-400">
                          · {period.range}
                        </span>
                      </p>
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {periodSlots.map((slot) => {
                          const active = selectedTime === slot.start;

                          return (
                            <button
                              key={`${slot.date}-${slot.start}`}
                              type="button"
                              onClick={() => setSelectedTime(slot.start)}
                              aria-pressed={active}
                              className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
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
                    </div>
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
