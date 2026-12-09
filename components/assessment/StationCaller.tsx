"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RECEPTION_STATIONS } from "@/lib/stations";

/**
 * Reception calls the selected patient to a station for the weight, height and
 * blood pressure check. The patient sees the station on their ticket page and
 * gets a sound, push and SMS alert.
 */
export function StationCaller({
  patientUuid,
  fullName,
  currentStation,
  onChanged,
}: {
  patientUuid: string;
  fullName: string;
  currentStation: string | null;
  onChanged: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const send = async (station: string | null) => {
    setBusy(station ?? "clear");
    setError(null);
    try {
      const response = await fetch(
        `/api/patient/${encodeURIComponent(patientUuid)}/station`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ station }),
        }
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not call the patient.");
      }
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not call the patient.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-medical-blue-light text-medical-blue-dark">
          <BellRing className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-gray-900">
            Call to reception station
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            For {fullName}&apos;s weight, height and blood pressure check. The
            patient is alerted on their phone.
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {RECEPTION_STATIONS.map((station) => {
          const active = currentStation === station;
          return (
            <Button
              key={station}
              size="sm"
              variant={active ? "success" : "secondary"}
              disabled={busy !== null}
              onClick={() => send(station)}
            >
              {busy === station ? "Calling…" : active ? `${station} · call again` : station}
            </Button>
          );
        })}
        {currentStation && (
          <Button
            size="sm"
            variant="outline"
            disabled={busy !== null}
            onClick={() => send(null)}
          >
            Cancel call
          </Button>
        )}
      </div>

      {currentStation && (
        <p className="mt-2 text-xs font-medium text-green-700">
          Called to {currentStation}.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-dark">
          {error}
        </p>
      )}
    </Card>
  );
}
