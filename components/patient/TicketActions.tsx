"use client";

import { useState } from "react";
import { MapPinCheck, Clock3, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { AppointmentStatus, PresenceSignal } from "@/lib/types";

const PRESENCE_STATUSES: AppointmentStatus[] = [
  "PENDING_RECEPTION",
  "APPROVED",
  "WAITING",
  "CALLED",
];
const CANCELLABLE_STATUSES: AppointmentStatus[] = [
  "PENDING_RECEPTION",
  "APPROVED",
  "WAITING",
];

/**
 * "I'm here" / "running late" signal and "cancel my visit", shown on the
 * patient's own ticket page. Both act on the ticket UUID in the page URL.
 */
export function TicketActions({
  patientId,
  status,
  presenceSignal,
  onChanged,
}: {
  patientId: string;
  status: AppointmentStatus;
  presenceSignal?: PresenceSignal;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const [sent, setSent] = useState<PresenceSignal | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signal = sent ?? presenceSignal;
  const base = `/api/patient/${encodeURIComponent(patientId)}`;

  const send = async (next: PresenceSignal) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${base}/presence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signal: next }),
      });
      if (!response.ok) throw new Error();
      setSent(next);
      onChanged();
    } catch {
      setError(t("presenceFail"));
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`${base}/cancel`, { method: "POST" });
      if (!response.ok) throw new Error();
      setConfirming(false);
      onChanged();
    } catch {
      setError(t("cancelFail"));
    } finally {
      setBusy(false);
    }
  };

  const canSignal = PRESENCE_STATUSES.includes(status);
  const canCancel = CANCELLABLE_STATUSES.includes(status);

  if (!canSignal && !canCancel) return null;

  return (
    <div className="space-y-3">
      {canSignal && (
        <div className="rounded-xl border border-gray-200 bg-white p-3">
          <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-gray-500">
            {t("presenceTitle")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => send("ARRIVED")}
              aria-pressed={signal === "ARRIVED"}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                signal === "ARRIVED"
                  ? "border-green-300 bg-green-50 text-green-700"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <MapPinCheck className="h-4 w-4" />
              {t("imHere")}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => send("RUNNING_LATE")}
              aria-pressed={signal === "RUNNING_LATE"}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
                signal === "RUNNING_LATE"
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              <Clock3 className="h-4 w-4" />
              {t("runningLate")}
            </button>
          </div>
          {signal && (
            <p className="mt-2 text-center text-xs text-gray-500">
              {signal === "ARRIVED" ? t("presenceHere") : t("presenceLate")}
            </p>
          )}
        </div>
      )}

      {canCancel &&
        (confirming ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
            <p className="text-sm font-medium text-red-800">{t("cancelAsk")}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={cancel}
                className="rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {t("cancelYes")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirming(false)}
                className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                {t("cancelNo")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
          >
            <XCircle className="h-4 w-4" />
            {t("cancelVisit")}
          </button>
        ))}

      {error && (
        <p role="alert" className="text-center text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
