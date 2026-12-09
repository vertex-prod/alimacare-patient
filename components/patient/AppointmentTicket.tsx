"use client";

import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  MapPin,
  Stethoscope,
  User,
} from "lucide-react";

import {
  PAYMENT_TYPE_LABELS,
  PRIORITY_LANE_LABELS,
} from "@/lib/intake-labels";
import { Logo } from "@/components/ui/Logo";
import { useI18n } from "@/lib/i18n";
import type { AppointmentBooking } from "@/lib/types";

function formatDayParts(date: string) {
  const value = new Date(`${date}T00:00:00+08:00`);

  return {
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

export function AppointmentTicket({
  booking,
  onReset,
}: {
  booking: AppointmentBooking;
  onReset: () => void;
}) {
  const { t } = useI18n();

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
        <header className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <Logo className="h-11 w-11 drop-shadow-md" />
            <div>
              <p className="text-lg font-semibold tracking-tight text-gray-900">
                AlimaCare
              </p>
              <p className="text-xs text-gray-400">Scheduled appointments</p>
            </div>
          </div>
          <Link
            href="/appointment"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-3 py-1.5 text-xs font-semibold text-gray-600 shadow-sm transition hover:text-medical-blue"
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Book another
          </Link>
        </header>

        <section className="min-w-0 rounded-[2rem] border border-white/70 bg-white/90 p-5 shadow-xl shadow-slate-200/60 backdrop-blur sm:p-8">
          <div className="text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-soft-green-light text-soft-green-dark">
          <CheckCircle2 className="h-7 w-7" />
        </span>
        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-soft-green-dark">
          Appointment booked
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          You are scheduled
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Keep your reference number. Reception can look it up if you need to
          change anything.
        </p>
      </div>

      <div className="mx-auto mt-6 max-w-md rounded-2xl border border-gray-200 bg-gray-50 p-5 text-left">
        <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
          Reference
        </p>
        <p className="mt-1 font-mono text-2xl font-bold tracking-tight text-gray-900">
          {booking.reference}
        </p>

        <dl className="mt-4 space-y-2.5 text-sm">
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-gray-500">
              <User className="h-3.5 w-3.5" />
              Patient
            </dt>
            <dd className="text-right font-medium text-gray-900">
              {booking.fullName}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-gray-500">
              <Stethoscope className="h-3.5 w-3.5" />
              Doctor
            </dt>
            <dd className="text-right font-medium text-gray-900">
              {booking.doctorName}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-gray-500">
              <MapPin className="h-3.5 w-3.5" />
              Department
            </dt>
            <dd className="text-right font-medium text-gray-900">
              {booking.department}
              {booking.room ? ` · ${booking.room}` : ""}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-gray-500">
              <CalendarDays className="h-3.5 w-3.5" />
              Date
            </dt>
            <dd className="text-right font-medium text-gray-900">
              {formatDayParts(booking.date).full}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-gray-500">
              <Clock3 className="h-3.5 w-3.5" />
              Time
            </dt>
            <dd className="text-right font-medium text-gray-900">
              {formatSlotTime(booking.time)}
            </dd>
          </div>
          {booking.priorityLane ? (
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-1.5 text-gray-500">
                <User className="h-3.5 w-3.5" />
                Priority lane
              </dt>
              <dd className="text-right font-medium text-gray-900">
                {PRIORITY_LANE_LABELS[booking.priorityLane]}
              </dd>
            </div>
          ) : null}
          {booking.paymentType ? (
            <div className="flex items-start justify-between gap-4">
              <dt className="flex items-center gap-1.5 text-gray-500">
                <CreditCard className="h-3.5 w-3.5" />
                Payment
              </dt>
              <dd className="text-right font-medium text-gray-900">
                {PAYMENT_TYPE_LABELS[booking.paymentType]}
              </dd>
            </div>
          ) : null}
          <div className="flex items-start justify-between gap-4">
            <dt className="text-gray-500">Status</dt>
            <dd className="text-right">
              <span className="rounded-full bg-medical-blue-light px-2.5 py-0.5 text-xs font-semibold text-medical-blue-dark">
                {booking.status === "BOOKED" ? "Booked" : booking.status}
              </span>
            </dd>
          </div>
        </dl>
      </div>

      <p className="mx-auto mt-5 max-w-md text-sm leading-6 text-gray-500">
        Please arrive 15 minutes early and bring a valid ID. If you cannot make
        it, call reception with your reference number so the slot can be
        released.
      </p>

      <p className="mt-3 text-center text-sm">
        <Link
          href={`/appointment/manage?ref=${encodeURIComponent(booking.reference)}`}
          className="font-semibold text-medical-blue hover:underline"
        >
          {t("mgLink")}
        </Link>
      </p>

      <div className="mt-6 flex flex-col items-center justify-center gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 sm:w-auto"
        >
          Book another appointment
        </button>
        <Link
          href="/patient"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-medical-blue px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-medical-blue-dark sm:w-auto"
        >
          Go to walk-in intake
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
        </section>
      </div>
    </main>
  );
}
