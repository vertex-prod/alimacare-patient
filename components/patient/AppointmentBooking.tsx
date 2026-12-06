"use client";

import Link from "next/link";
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
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";

import { Logo } from "@/components/ui/Logo";
import { loadProfiles, type SavedProfile } from "@/lib/saved-profiles";
import type {
  AppointmentBooking,
  AppointmentDoctor,
  AppointmentSlot,
} from "@/lib/types";

type Step = "doctor" | "schedule" | "details" | "done";

interface DetailsForm {
  fullName: string;
  dob: string;
  sex: "Male" | "Female" | "Other";
  contactNumber: string;
  reason: string;
  consentGiven: boolean;
}

const INITIAL_DETAILS: DetailsForm = {
  fullName: "",
  dob: "",
  sex: "Male",
  contactNumber: "",
  reason: "",
  consentGiven: false,
};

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

function ageFromDob(dob: string): number | null {
  if (!dob) return null;

  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const month = today.getMonth() - birth.getMonth();

  if (month < 0 || (month === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }

  return age >= 0 ? age : null;
}

function Header() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 px-1">
      <Link href="/patient" className="flex items-center gap-3">
        <Logo className="h-11 w-11 drop-shadow-md" />
        <div>
          <p className="text-lg font-semibold tracking-tight text-gray-900">
            AlimaCare
          </p>
          <p className="text-xs text-gray-400">Scheduled appointments</p>
        </div>
      </Link>
      <Link
        href="/patient"
        className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-600 shadow-sm transition hover:text-medical-blue"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Walk-in intake
      </Link>
    </header>
  );
}

function StepBadge({ step }: { step: Step }) {
  const current = step === "doctor" ? 1 : step === "schedule" ? 2 : step === "details" ? 3 : 4;

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-soft-green-light px-3 py-1 text-xs font-semibold text-soft-green-dark">
      <ShieldCheck className="h-3.5 w-3.5" />
      Step {current} of 3
    </span>
  );
}

export function AppointmentBooking() {
  const [step, setStep] = useState<Step>("doctor");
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

  const [profiles, setProfiles] = useState<SavedProfile[]>([]);
  const [profileId, setProfileId] = useState("");
  const [details, setDetails] = useState<DetailsForm>(INITIAL_DETAILS);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [booking, setBooking] = useState<AppointmentBooking | null>(null);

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

    queueMicrotask(() => {
      if (active) setProfiles(loadProfiles());
    });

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

  const days = useMemo(() => {
    const unique = Array.from(new Set(slots.map((slot) => slot.date)));

    return unique.sort();
  }, [slots]);

  const daySlots = useMemo(
    () => slots.filter((slot) => slot.date === selectedDate),
    [slots, selectedDate]
  );

  const applyProfile = (id: string) => {
    setProfileId(id);

    const profile = profiles.find((item) => item.id === id);

    if (!profile) return;

    setDetails((current) => ({
      ...current,
      fullName: profile.fullName,
      dob: profile.dob,
      sex: profile.sex,
      contactNumber: profile.contactNumber,
    }));
  };

  const selectDoctor = (item: AppointmentDoctor) => {
    setDoctor(item);
    setError(null);
  };

  const continueToSchedule = () => {
    if (!doctor) return;
    setError(null);
    setStep("schedule");
  };

  const continueToDetails = () => {
    if (!selectedDate || !selectedTime) return;
    setError(null);
    setStep("details");
  };

  const submit = async () => {
    if (!doctor || !selectedDate || !selectedTime) return;

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          doctorId: doctor.id,
          date: selectedDate,
          time: selectedTime.slice(0, 5),
          fullName: details.fullName,
          dob: details.dob,
          sex: details.sex,
          contactNumber: details.contactNumber,
          reason: details.reason,
          consentGiven: details.consentGiven,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        appointment?: AppointmentBooking;
        error?: string;
      };

      if (!response.ok || !payload.appointment) {
        throw new Error(payload.error ?? "Could not book the appointment.");
      }

      setBooking(payload.appointment);
      setStep("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not book the appointment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep("doctor");
    setDoctor(null);
    setSlots([]);
    setSelectedDate(null);
    setSelectedTime(null);
    setBooking(null);
    setDetails(INITIAL_DETAILS);
    setProfileId("");
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const selectedDayLabel = selectedDate ? formatDayParts(selectedDate).full : "";

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#f3f7fc] px-4 py-8 sm:px-6 lg:px-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 top-10 h-72 w-72 rounded-full bg-medical-blue/10 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-soft-green/10 blur-3xl" />
      </div>

      <div className="relative mx-auto w-full min-w-0 max-w-3xl space-y-5">
        <Header />

        <section className="min-w-0 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-xl shadow-slate-200/60 backdrop-blur sm:p-8">
          {step === "doctor" ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
                    Book an appointment
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    Choose your doctor
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    Pick a doctor and we will show their open 30-minute slots
                    for the next 7 days.
                  </p>
                </div>
                <StepBadge step={step} />
              </div>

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
                <p role="alert" className="mt-6 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark">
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
                        onClick={() => selectDoctor(item)}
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
                onClick={continueToSchedule}
                disabled={!doctor}
                className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>

              <p className="mt-4 text-center text-xs leading-5 text-gray-400">
                For a life-threatening emergency, go straight to ER triage. Do
                not wait for an appointment.
              </p>
            </div>
          ) : null}

          {step === "schedule" && doctor ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
                    Book an appointment
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    Choose a date and time
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    {doctor.fullName} · {doctor.department}
                    {doctor.room ? ` · ${doctor.room}` : ""}
                  </p>
                </div>
                <StepBadge step={step} />
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep("doctor");
                  setError(null);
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
                <p role="alert" className="mt-6 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark">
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
                          <span className={`block text-[11px] font-semibold uppercase tracking-wide ${active ? "text-white/75" : "text-gray-400"}`}>
                            {parts.weekday}
                          </span>
                          <span className="mt-0.5 block text-lg font-bold leading-6">
                            {parts.day}
                          </span>
                          <span className={`block text-[11px] font-medium ${active ? "text-white/75" : "text-gray-400"}`}>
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

              {error ? (
                <p role="alert" className="mt-4 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark">
                  {error}
                </p>
              ) : null}

              <button
                type="button"
                onClick={continueToDetails}
                disabled={!selectedDate || !selectedTime}
                className="group mt-7 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </button>
            </div>
          ) : null}

          {step === "details" && doctor && selectedDate && selectedTime ? (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-medical-blue">
                    Book an appointment
                  </p>
                  <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                    Patient details
                  </h1>
                  <p className="mt-1 text-sm text-gray-500">
                    These details go to the doctor and reception.
                  </p>
                </div>
                <StepBadge step={step} />
              </div>

              <button
                type="button"
                onClick={() => {
                  setStep("schedule");
                  setError(null);
                }}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-gray-500 transition hover:text-gray-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change date or time
              </button>

              <div className="mt-5 rounded-2xl border border-medical-blue/20 bg-medical-blue-light/20 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-medical-blue-dark">
                  <CalendarDays className="h-4 w-4" />
                  Appointment
                </p>
                <p className="mt-1 text-sm font-semibold text-gray-900">
                  {selectedDayLabel} · {formatSlotTime(selectedTime)}
                </p>
                <p className="mt-0.5 text-sm text-gray-600">
                  {doctor.fullName} · {doctor.specialty}
                  {doctor.room ? ` · ${doctor.room}` : ""}
                </p>
              </div>

              {profiles.length > 0 ? (
                <div className="mt-5">
                  <label htmlFor="saved-profile" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Use saved details
                  </label>
                  <select
                    id="saved-profile"
                    value={profileId}
                    onChange={(event) => applyProfile(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Enter details manually</option>
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.fullName} · {profile.dob}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="full-name" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Full name <span className="text-red">*</span>
                  </label>
                  <input
                    id="full-name"
                    value={details.fullName}
                    onChange={(event) =>
                      setDetails((current) => ({ ...current, fullName: event.target.value }))
                    }
                    autoComplete="name"
                    className={inputClass}
                    placeholder="Juan Dela Cruz"
                  />
                </div>

                <div>
                  <label htmlFor="dob" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Date of birth <span className="text-red">*</span>
                  </label>
                  <input
                    id="dob"
                    type="date"
                    value={details.dob}
                    max={new Date().toISOString().slice(0, 10)}
                    onChange={(event) =>
                      setDetails((current) => ({ ...current, dob: event.target.value }))
                    }
                    className={inputClass}
                  />
                  {ageFromDob(details.dob) !== null ? (
                    <p className="mt-1 text-xs text-gray-400">
                      {ageFromDob(details.dob)} years old
                    </p>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="sex" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Sex <span className="text-red">*</span>
                  </label>
                  <select
                    id="sex"
                    value={details.sex}
                    onChange={(event) =>
                      setDetails((current) => ({
                        ...current,
                        sex: event.target.value as DetailsForm["sex"],
                      }))
                    }
                    className={inputClass}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="contact" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Contact number <span className="text-red">*</span>
                  </label>
                  <input
                    id="contact"
                    type="tel"
                    inputMode="tel"
                    value={details.contactNumber}
                    onChange={(event) =>
                      setDetails((current) => ({
                        ...current,
                        contactNumber: event.target.value,
                      }))
                    }
                    autoComplete="tel"
                    className={inputClass}
                    placeholder="09171234567"
                  />
                  <p className="mt-1 text-xs text-gray-400">
                    Reception will use this if the schedule changes.
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="reason" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Reason for visit <span className="text-red">*</span>
                  </label>
                  <textarea
                    id="reason"
                    rows={3}
                    value={details.reason}
                    onChange={(event) =>
                      setDetails((current) => ({ ...current, reason: event.target.value }))
                    }
                    className={inputClass}
                    placeholder="Briefly describe your symptoms or the reason for the appointment"
                    maxLength={500}
                  />
                  <p className="mt-1 text-right text-xs text-gray-400">
                    {details.reason.length}/500
                  </p>
                </div>
              </div>

              <label className="mt-5 flex items-start gap-3 rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <input
                  type="checkbox"
                  checked={details.consentGiven}
                  onChange={(event) =>
                    setDetails((current) => ({
                      ...current,
                      consentGiven: event.target.checked,
                    }))
                  }
                  className="mt-0.5 h-4 w-4 rounded border-gray-300 text-medical-blue focus:ring-medical-blue"
                />
                <span className="text-sm leading-6 text-gray-600">
                  I consent to AlimaCare storing these details and sharing them
                  with the selected doctor and reception for this appointment,
                  in line with the Data Privacy Act of 2012.
                </span>
              </label>

              {error ? (
                <p role="alert" className="mt-4 rounded-xl bg-red-light px-4 py-3 text-sm text-red-dark">
                  {error}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => void submit()}
                disabled={submitting}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-medical-blue/20 transition hover:bg-medical-blue-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-medical-blue focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Booking…
                  </>
                ) : (
                  <>
                    Confirm appointment
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          ) : null}

          {step === "done" && booking ? (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-soft-green-light text-soft-green-dark">
                <CheckCircle2 className="h-7 w-7" />
              </span>
              <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-soft-green-dark">
                Appointment booked
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                You are scheduled
              </h1>
              <p className="mt-1 text-sm text-gray-500">
                Keep your reference number. Reception can look it up if you
                need to change anything.
              </p>

              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-gray-200 bg-gray-50 p-5 text-left">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
                  Reference
                </p>
                <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-gray-900">
                  {booking.reference}
                </p>

                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Patient</dt>
                    <dd className="text-right font-medium text-gray-900">{booking.fullName}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Doctor</dt>
                    <dd className="text-right font-medium text-gray-900">{booking.doctorName}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Department</dt>
                    <dd className="text-right font-medium text-gray-900">{booking.department}</dd>
                  </div>
                  {booking.room ? (
                    <div className="flex items-start justify-between gap-4">
                      <dt className="text-gray-500">Room</dt>
                      <dd className="text-right font-medium text-gray-900">{booking.room}</dd>
                    </div>
                  ) : null}
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Date</dt>
                    <dd className="text-right font-medium text-gray-900">
                      {formatDayParts(booking.date).full}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Time</dt>
                    <dd className="text-right font-medium text-gray-900">
                      {formatSlotTime(booking.time)}
                    </dd>
                  </div>
                  <div className="flex items-start justify-between gap-4">
                    <dt className="text-gray-500">Status</dt>
                    <dd className="text-right">
                      <span className="rounded-full bg-medical-blue-light px-2.5 py-0.5 text-xs font-semibold text-medical-blue-dark">
                        Booked
                      </span>
                    </dd>
                  </div>
                </dl>
              </div>

              <p className="mx-auto mt-5 max-w-md text-sm leading-6 text-gray-500">
                Please arrive 15 minutes early and bring a valid ID. If you
                cannot make it, call reception with your reference number so
                the slot can be released.
              </p>

              <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={reset}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 sm:w-auto"
                >
                  Book another appointment
                </button>
                <Link
                  href="/patient"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-medical-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-medical-blue-dark sm:w-auto"
                >
                  Go to walk-in intake
                </Link>
              </div>
            </div>
          ) : null}
        </section>

        <p className="flex items-center justify-center gap-1.5 px-1 text-center text-xs text-gray-400">
          <User className="h-3.5 w-3.5" />
          Your details are used only for this appointment.
        </p>
      </div>
    </main>
  );
}
