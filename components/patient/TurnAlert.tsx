"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import type { AppointmentStatus } from "@/lib/types";

type Alert = "next" | "called" | null;

const STORAGE_KEY = "alimacare:sound-alerts";

type AudioCtor = typeof AudioContext;

function getAudioCtor(): AudioCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext
  );
}

function playTones(ctx: AudioContext, notes: number[], gap = 0.22) {
  const start = ctx.currentTime + 0.02;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = start + i * gap;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + gap * 0.95);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + gap);
  });
}

/**
 * Alerts the patient when they are next in line ("next") and when they are
 * called ("called"). Fires only on a change seen while the page is open, so a
 * refresh never replays an old alert. Browsers only allow sound after a tap,
 * so the patient turns it on once with the bell button.
 */
export function useTurnAlert(
  status: AppointmentStatus | undefined,
  patientsAhead: number | undefined
) {
  const [enabled, setEnabled] = useState(false);
  const [alert, setAlert] = useState<Alert>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const prev = useRef<{
    status?: AppointmentStatus;
    ahead?: number;
  }>({});
  const repeatTimer = useRef<ReturnType<typeof setInterval> | undefined>(
    undefined
  );

  const stopRepeat = useCallback(() => {
    if (repeatTimer.current) {
      clearInterval(repeatTimer.current);
      repeatTimer.current = undefined;
    }
  }, []);

  const ensureContext = useCallback(() => {
    if (!ctxRef.current) {
      const Ctor = getAudioCtor();
      if (!Ctor) return null;
      ctxRef.current = new Ctor();
    }
    if (ctxRef.current.state === "suspended") void ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  // Remember the choice for this tab; audio itself still needs a fresh tap.
  useEffect(() => {
    queueMicrotask(() => {
      if (sessionStorage.getItem(STORAGE_KEY) === "1") setEnabled(true);
    });
  }, []);

  // After a refresh the browser re-locks audio: unlock on the first tap.
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => ensureContext();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, [enabled, ensureContext]);

  const fire = useCallback(
    (kind: Exclude<Alert, null>) => {
      setAlert(kind);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(kind === "called" ? [400, 150, 400, 150, 400] : [250]);
      }
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;

      stopRepeat();
      const notes =
        kind === "called" ? [784, 988, 1175, 1568] : [659, 880];
      playTones(ctx, notes);

      if (kind === "called") {
        let rounds = 0;
        repeatTimer.current = setInterval(() => {
          rounds += 1;
          if (rounds > 4) return stopRepeat();
          playTones(ctx, notes);
        }, 3000);
      }
    },
    [enabled, ensureContext, stopRepeat]
  );

  useEffect(() => {
    const before = prev.current;
    prev.current = { status, ahead: patientsAhead };

    if (!status || before.status === undefined) return;

    if (status === "CALLED" && before.status !== "CALLED") {
      queueMicrotask(() => fire("called"));
      return;
    }

    const becameNext =
      status === "WAITING" &&
      patientsAhead === 0 &&
      before.ahead !== undefined &&
      before.ahead > 0;

    if (becameNext) queueMicrotask(() => fire("next"));
  }, [status, patientsAhead, fire]);

  useEffect(() => stopRepeat, [stopRepeat]);

  const toggle = () => {
    if (enabled) {
      stopRepeat();
      sessionStorage.removeItem(STORAGE_KEY);
      setEnabled(false);
      return;
    }
    const ctx = ensureContext();
    if (ctx) playTones(ctx, [659, 880]); // confirmation chime
    sessionStorage.setItem(STORAGE_KEY, "1");
    setEnabled(true);
  };

  const dismiss = () => {
    stopRepeat();
    setAlert(null);
  };

  return { enabled, toggle, alert, dismiss };
}

export function TurnAlertBanner({
  enabled,
  toggle,
  alert,
  dismiss,
}: ReturnType<typeof useTurnAlert>) {
  return (
    <div className="space-y-2">
      {alert && (
        <div
          role="alert"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${
            alert === "called"
              ? "animate-pulse bg-green-600 text-white"
              : "bg-amber-100 text-amber-900"
          }`}
        >
          <BellRing className="h-5 w-5 shrink-0" />
          <p className="flex-1">
            {alert === "called"
              ? "It's your turn! Please proceed now."
              : "You're next! Please get ready."}
          </p>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-lg bg-white/25 px-3 py-1 text-xs font-bold hover:bg-white/40"
          >
            OK
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={toggle}
        aria-pressed={enabled}
        className={`flex w-full items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition ${
          enabled
            ? "border-green-200 bg-green-50 text-green-700"
            : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
        }`}
      >
        {enabled ? (
          <Bell className="h-4 w-4" />
        ) : (
          <BellOff className="h-4 w-4" />
        )}
        {enabled ? "Sound alerts on" : "Turn on sound alerts"}
      </button>
    </div>
  );
}
