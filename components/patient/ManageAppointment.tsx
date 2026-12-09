"use client";

import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Clock3, Stethoscope, User } from "lucide-react";

import { Logo } from "@/components/ui/Logo";
import { LanguageSwitcher, useI18n, type MessageKey } from "@/lib/i18n";
import type { AppointmentBooking, AppointmentSlot } from "@/lib/types";

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(`${date}T00:00:00+08:00`));
}

function formatTime(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(Date.UTC(2000, 0, 1, hour, minute)));
}

type Mode = "view" | "pick" | "confirmCancel";

export function ManageAppointment({
  initialReference,
}: {
  initialReference: string;
}) {
  const { t } = useI18n();
  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState<AppointmentBooking | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [slots, setSlots] = useState<AppointmentSlot[] | null>(null);
  const [chosen, setChosen] = useState<AppointmentSlot | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const call = async (
    action: "lookup" | "cancel" | "reschedule",
    extra: Record<string, string> = {}
  ) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/appointments/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reference, phone, ...extra }),
      });
      const data = (await response.json()) as {
        appointment?: AppointmentBooking;
        error?: string;
      };
      if (!response.ok || !data.appointment) {
        setError(
          response.status === 404 && action === "lookup"
            ? t("mgNotFound")
            : (data.error ?? t("mgNotFound"))
        );
        return null;
      }
      setBooking(data.appointment);
      return data.appointment;
    } catch {
      setError(t("mgNotFound"));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const openPicker = async () => {
    if (!booking) return;
    setMode("pick");
    setChosen(null);
    setSlots(null);
    try {
      const response = await fetch(
        `/api/appointments/slots?doctorId=${encodeURIComponent(booking.doctorId)}`,
        { cache: "no-store" }
      );
      const data = (await response.json()) as { slots?: AppointmentSlot[] };
      setSlots(data.slots ?? []);
    } catch {
      setSlots([]);
    }
  };

  const confirmReschedule = async () => {
    if (!chosen) return;
    const updated = await call("reschedule", {
      date: chosen.date,
      time: chosen.start,
    });
    if (updated) {
      setMessage(t("rescheduled"));
      setMode("view");
    }
  };

  const confirmCancel = async () => {
    const updated = await call("cancel");
    if (updated) {
      setMessage(t("cancelledAppt"));
      setMode("view");
    }
  };

  const active = booking?.status === "BOOKED" || booking?.status === "CONFIRMED";
  const byDate = new Map<string, AppointmentSlot[]>();
  for (const slot of slots ?? []) {
    byDate.set(slot.date, [...(byDate.get(slot.date) ?? []), slot]);
  }

  return (
    <main className="min-h-dvh bg-[#f3f7fc] px-4 py-8">
      <div className="mx-auto w-full max-w-lg space-y-5">
        <header className="flex items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-3">
            <Logo className="h-10 w-10" />
            <p className="text-lg font-semibold text-gray-900">AlimaCare</p>
          </div>
          <LanguageSwitcher />
        </header>

        <section className="rounded-3xl border border-white/70 bg-white p-5 shadow-xl shadow-slate-200/60 sm:p-7">
          <h1 className="text-xl font-bold text-gray-900">{t("mgTitle")}</h1>

          {!booking ? (
            <form
              className="mt-3 space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                void call("lookup");
              }}
            >
              <p className="text-sm text-gray-500">{t("mgIntro")}</p>
              <label className="block text-sm font-medium text-gray-700">
                {t("refLabel")}
                <input
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="APT-000123"
                  autoCapitalize="characters"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 font-mono"
                  required
                />
              </label>
              <label className="block text-sm font-medium text-gray-700">
                {t("phoneLabel")}
                <input
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  inputMode="tel"
                  placeholder="09XXXXXXXXX"
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2"
                  required
                />
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-medical-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-medical-blue-dark disabled:opacity-60"
              >
                {busy ? t("finding") : t("find")}
              </button>
            </form>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <p className="font-mono text-xl font-bold text-gray-900">
                  {booking.reference}
                </p>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <User className="h-3.5 w-3.5" />
                      {t("mgPatient")}
                    </dt>
                    <dd className="font-medium text-gray-900">{booking.fullName}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <Stethoscope className="h-3.5 w-3.5" />
                      {t("mgDoctor")}
                    </dt>
                    <dd className="font-medium text-gray-900">{booking.doctorName}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {t("mgDate")}
                    </dt>
                    <dd className="font-medium text-gray-900">{formatDate(booking.date)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="flex items-center gap-1.5 text-gray-500">
                      <Clock3 className="h-3.5 w-3.5" />
                      {t("mgTime")}
                    </dt>
                    <dd className="font-medium text-gray-900">{formatTime(booking.time)}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-gray-500">{t("status")}</dt>
                    <dd className="font-semibold text-medical-blue-dark">
                      {t(`ap_${booking.status}` as MessageKey)}
                    </dd>
                  </div>
                </dl>
              </div>

              {message && (
                <p role="status" className="rounded-xl bg-green-50 p-3 text-center text-sm font-medium text-green-800">
                  {message}
                </p>
              )}

              {active && mode === "view" && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={openPicker}
                    className="rounded-xl bg-medical-blue px-3 py-2.5 text-sm font-semibold text-white hover:bg-medical-blue-dark"
                  >
                    {t("reschedule")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("confirmCancel")}
                    className="rounded-xl border border-red-200 px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
                  >
                    {t("cancelAppt")}
                  </button>
                </div>
              )}

              {mode === "confirmCancel" && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
                  <p className="text-sm font-medium text-red-800">{t("cancelApptAsk")}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={confirmCancel}
                      className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {busy ? t("working") : t("cancelYes")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("view")}
                      className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700"
                    >
                      {t("back")}
                    </button>
                  </div>
                </div>
              )}

              {mode === "pick" && (
                <div className="space-y-3">
                  <p className="text-sm font-semibold text-gray-900">{t("pickNewSlot")}</p>
                  {slots === null ? (
                    <p className="text-sm text-gray-500">{t("working")}</p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-gray-500">{t("noSlots")}</p>
                  ) : (
                    [...byDate.entries()].map(([date, list]) => (
                      <div key={date}>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                          {formatDate(date)}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {list.map((slot) => {
                            const selected =
                              chosen?.date === slot.date && chosen.start === slot.start;
                            return (
                              <button
                                key={`${slot.date}-${slot.start}`}
                                type="button"
                                onClick={() => setChosen(slot)}
                                aria-pressed={selected}
                                className={`rounded-lg border px-3 py-1.5 text-sm font-medium ${
                                  selected
                                    ? "border-medical-blue bg-medical-blue text-white"
                                    : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                              >
                                {formatTime(slot.start)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={!chosen || busy}
                      onClick={confirmReschedule}
                      className="rounded-xl bg-medical-blue px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                    >
                      {busy ? t("working") : t("confirmNew")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode("view")}
                      className="rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-semibold text-gray-700"
                    >
                      {t("back")}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-center text-sm text-red-700">
              {error}
            </p>
          )}
        </section>

        <p className="text-center">
          <Link href="/appointment" className="text-sm font-semibold text-medical-blue hover:underline">
            {t("bookNew")}
          </Link>
        </p>
      </div>
    </main>
  );
}
