"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing } from "lucide-react";
import type { AppointmentStatus } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

/** Heads-up threshold: matches SOON_AHEAD in lib/sms.ts (server alerts). */
const SOON_AHEAD = 3;

type Alert = "reception" | "soon" | "next" | "called" | null;

/** Set once the patient has answered the pop-up, so it never shows again. */
const ASKED_KEY = "alimacare:alerts-asked";
/** Set when the patient chose Allow. */
const ALLOW_KEY = "alimacare:alerts-allowed";
/** Set when the patient chose Not now (alerts stay off). */
const MUTE_KEY = "alimacare:sound-muted";

type AudioCtor = typeof AudioContext;

function getAudioCtor(): AudioCtor | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext
  );
}

const TERMINAL: AppointmentStatus[] = [
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
  "ARCHIVED",
];

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Background alerts (work even when the site is closed). Returns success. */
async function enablePush(patientRef: string): Promise<boolean> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (
    !key ||
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return false;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return false;

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const subscription =
      (await registration.pushManager.getSubscription()) ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(key),
      }));

    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        patientId: patientRef,
        subscription: subscription.toJSON(),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function disablePush() {
  try {
    const registration = await navigator.serviceWorker?.getRegistration("/sw.js");
    const subscription = await registration?.pushManager.getSubscription();
    await subscription?.unsubscribe();
  } catch {
    // Nothing to clean up.
  }
}

function playTones(ctx: AudioContext, notes: number[], gap = 0.4) {
  const start = ctx.currentTime + 0.02;
  // Each note keeps ringing after the next one starts, so the chime is longer.
  const ring = gap * 2.4;
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = start + i * gap;
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + ring);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + ring);
  });
}

/**
 * Alerts the patient when they are next in line ("next") and when they are
 * called ("called"). Fires only on a change seen while the page is open, so a
 * refresh never replays an old alert. The patient is asked once, in a pop-up,
 * whether to turn on sound and notifications; the answer is remembered on this
 * device and nothing is shown on the page afterwards. Browsers only allow
 * audio after a touch, so the sound also unlocks on the first tap anywhere.
 */
export function useTurnAlert(
  status: AppointmentStatus | undefined,
  patientsAhead: number | undefined,
  patientRef: string | undefined,
  reception?: { station?: string; calledAt?: string }
) {
  const [enabled, setEnabled] = useState(true);
  const [audioReady, setAudioReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const [needsInstall, setNeedsInstall] = useState(false);

  // iPhone/iPad only allow background alerts for an installed web app.
  useEffect(() => {
    queueMicrotask(() => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      const standalone =
        window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true;
      setNeedsInstall(ios && !standalone);
    });
  }, []);
  const [alert, setAlert] = useState<Alert>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const prev = useRef<{
    status?: AppointmentStatus;
    ahead?: number;
    call?: string;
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
      const created = new Ctor();
      created.addEventListener("statechange", () =>
        setAudioReady(created.state === "running")
      );
      ctxRef.current = created;
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") void ctx.resume();
    setAudioReady(ctx.state === "running");
    return ctx;
  }, []);

  // Remember the patient's earlier choice on this device and, if they have
  // never been asked, show the pop-up once the ticket has loaded.
  const finished = status !== undefined && TERMINAL.includes(status);

  useEffect(() => {
    queueMicrotask(() => {
      const muted = localStorage.getItem(MUTE_KEY) === "1";
      const allow = localStorage.getItem(ALLOW_KEY) === "1";
      const asked = localStorage.getItem(ASKED_KEY) === "1" || muted || allow;

      if (muted) setEnabled(false);
      if (allow) setAllowed(true);
      if (!asked && status !== undefined && !finished) setPrompt(true);
    });
  }, [status, finished]);

  // Unlock audio on the first touch. If the page was reached after a tap (for
  // example from the registration form) the browser may already allow sound,
  // so try right away too. Notification permission is only asked for from the
  // Allow button, never out of the blue.
  useEffect(() => {
    if (!enabled || finished) return;

    queueMicrotask(() => {
      ensureContext();
    });

    const unlock = () => {
      ensureContext();
    };
    const events = ["pointerdown", "touchstart", "keydown"] as const;
    for (const name of events) {
      window.addEventListener(name, unlock, { once: true, passive: true });
    }
    return () => {
      for (const name of events) window.removeEventListener(name, unlock);
    };
  }, [enabled, finished, ensureContext]);

  const fire = useCallback(
    (kind: Exclude<Alert, null>) => {
      setAlert(kind);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(
          kind === "called" || kind === "reception"
            ? [400, 150, 400, 150, 400]
            : [250]
        );
      }
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;

      stopRepeat();
      const notes =
        kind === "called"
          ? [784, 988, 1175, 1568, 1175, 1568]
          : kind === "reception"
            ? [784, 988, 784, 988, 1175]
          : kind === "next"
            ? [659, 880, 659, 880]
            : [659, 880];
      playTones(ctx, notes);

      // The early heads-up chimes once and does not repeat.
      if (kind === "soon") return;

      // "called" repeats longer and more often; "next" repeats twice.
      const maxRounds = kind === "called" ? 6 : kind === "reception" ? 4 : 2;
      const everyMs = kind === "called" ? 4500 : kind === "reception" ? 4000 : 3500;
      let rounds = 0;
      repeatTimer.current = setInterval(() => {
        rounds += 1;
        if (rounds > maxRounds) return stopRepeat();
        playTones(ctx, notes);
      }, everyMs);
    },
    [enabled, ensureContext, stopRepeat]
  );

  useEffect(() => {
    const before = prev.current;
    // Changes every time reception calls (again), so a re-call alerts again.
    const callKey =
      status === "PENDING_RECEPTION" && reception?.station
        ? (reception.calledAt ?? reception.station)
        : undefined;
    prev.current = { status, ahead: patientsAhead, call: callKey };

    if (!status || before.status === undefined) return;

    if (callKey && callKey !== before.call) {
      queueMicrotask(() => fire("reception"));
      return;
    }

    if (status === "CALLED" && before.status !== "CALLED") {
      queueMicrotask(() => fire("called"));
      return;
    }

    // Approved patients are already in line for the doctor, same as waiting.
    const inLine = status === "WAITING" || status === "APPROVED";

    const becameNext =
      inLine &&
      patientsAhead === 0 &&
      before.ahead !== undefined &&
      before.ahead > 0;

    if (becameNext) {
      queueMicrotask(() => fire("next"));
      return;
    }

    const becameSoon =
      inLine &&
      patientsAhead !== undefined &&
      patientsAhead > 0 &&
      patientsAhead <= SOON_AHEAD &&
      before.ahead !== undefined &&
      before.ahead > SOON_AHEAD;

    if (becameSoon) queueMicrotask(() => fire("soon"));
  }, [status, patientsAhead, reception?.station, reception?.calledAt, fire]);

  useEffect(() => stopRepeat, [stopRepeat]);

  // The visit is finished: end background alerts automatically.
  useEffect(() => {
    if (status && TERMINAL.includes(status)) {
      void disablePush();
      queueMicrotask(() => setPrompt(false));
    }
  }, [status]);

  // Re-attach background alerts if notifications are already allowed.
  useEffect(() => {
    if (
      !enabled ||
      !allowed ||
      !patientRef ||
      finished ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted"
    ) {
      return;
    }
    void enablePush(patientRef);
  }, [enabled, allowed, patientRef, finished]);

  // Patient taps Allow in the pop-up: unlock sound and ask for notifications.
  const allow = () => {
    localStorage.setItem(ASKED_KEY, "1");
    localStorage.setItem(ALLOW_KEY, "1");
    localStorage.removeItem(MUTE_KEY);
    setAllowed(true);
    setEnabled(true);
    setPrompt(false);
    const ctx = ensureContext();
    if (ctx) playTones(ctx, [659, 880]); // confirmation chime

    if (patientRef) void enablePush(patientRef);
  };

  // Patient taps Not now: alerts stay off on this device and we do not ask again.
  const notNow = () => {
    stopRepeat();
    localStorage.setItem(ASKED_KEY, "1");
    localStorage.setItem(MUTE_KEY, "1");
    localStorage.removeItem(ALLOW_KEY);
    void disablePush();
    setAllowed(false);
    setEnabled(false);
    setPrompt(false);
  };

  const dismiss = () => {
    stopRepeat();
    setAlert(null);
  };

  return {
    prompt,
    needsInstall,
    audioReady,
    allow,
    notNow,
    alert,
    dismiss,
    ahead: patientsAhead,
    station: reception?.station,
  };
}

export function TurnAlertBanner({
  prompt,
  needsInstall,
  allow,
  notNow,
  alert,
  dismiss,
  ahead,
  station,
}: ReturnType<typeof useTurnAlert>) {
  const { t } = useI18n();
  const allowRef = useRef<HTMLButtonElement>(null);

  // Focus the main button when the pop-up opens.
  useEffect(() => {
    if (prompt) allowRef.current?.focus();
  }, [prompt]);

  // Escape means "Not now".
  useEffect(() => {
    if (!prompt) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") notNow();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [prompt, notNow]);

  return (
    <>
      {alert && (
        <div
          role="alert"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${
            alert === "called"
              ? "animate-pulse bg-green-600 text-white"
              : alert === "reception"
                ? "animate-pulse bg-medical-blue text-white"
              : alert === "next"
                ? "bg-amber-100 text-amber-900"
                : "bg-blue-50 text-blue-900"
          }`}
        >
          <BellRing className="h-5 w-5 shrink-0" />
          <p className="flex-1">
            {alert === "called"
              ? t("alertCalled")
              : alert === "reception"
                ? t("alertReception", { station: station ?? "" })
              : alert === "next"
                ? t("alertNext")
                : t("alertSoon", { n: ahead ?? SOON_AHEAD })}
          </p>
          <button
            type="button"
            onClick={dismiss}
            className="rounded-lg bg-white/25 px-3 py-1 text-xs font-bold hover:bg-white/40"
          >
            {t("ok")}
          </button>
        </div>
      )}

      {prompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 px-4 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="alert-prompt-title"
            aria-describedby="alert-prompt-body"
            className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl"
          >
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-medical-blue-light text-medical-blue-dark">
              <BellRing className="h-7 w-7" />
            </span>
            <h2
              id="alert-prompt-title"
              className="mt-4 text-lg font-bold text-gray-900"
            >
              {t("alertPromptTitle")}
            </h2>
            <p
              id="alert-prompt-body"
              className="mt-2 text-sm leading-6 text-gray-500"
            >
              {t("alertPromptBody")}
            </p>
            {needsInstall && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-left text-xs leading-5 text-amber-900">
                {t("iosHint")}
              </p>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={notNow}
                className="rounded-xl border border-gray-200 bg-white px-3 py-3 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
              >
                {t("alertLater")}
              </button>
              <button
                ref={allowRef}
                type="button"
                onClick={allow}
                className="rounded-xl bg-medical-blue px-3 py-3 text-sm font-semibold text-white transition hover:bg-medical-blue-dark"
              >
                {t("alertAllow")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
