"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, ShieldCheck } from "lucide-react";
import type { AppointmentStatus } from "@/lib/types";
import { useI18n } from "@/lib/i18n";

/** Heads-up threshold: matches SOON_AHEAD in lib/sms.ts (server alerts). */
const SOON_AHEAD = 3;

type Alert = "soon" | "next" | "called" | null;

/** Set when the patient taps Allow; the permission card never shows again. */
const ALLOW_KEY = "alimacare:alerts-allowed";
/** Set only if the patient turns alerts off. */
const MUTE_KEY = "alimacare:sound-muted";
/** "Not now" hides the card for this visit only. */
const LATER_KEY = "alimacare:alerts-later";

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
 * refresh never replays an old alert. Sound is on by default. Browsers only
 * allow audio after the person has touched the page, so it unlocks itself on
 * the first tap, click or key press anywhere (the registration form already
 * gives one). The bell button is now only a mute switch.
 */
export function useTurnAlert(
  status: AppointmentStatus | undefined,
  patientsAhead: number | undefined,
  patientRef: string | undefined
) {
  const [enabled, setEnabled] = useState(true);
  const [audioReady, setAudioReady] = useState(false);
  const [allowed, setAllowed] = useState(false);
  const [later, setLater] = useState(false);
  const [background, setBackground] = useState(false);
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

  // Remember the patient's earlier choices on this device.
  useEffect(() => {
    queueMicrotask(() => {
      if (localStorage.getItem(MUTE_KEY) === "1") setEnabled(false);
      if (localStorage.getItem(ALLOW_KEY) === "1") setAllowed(true);
      if (sessionStorage.getItem(LATER_KEY) === "1") setLater(true);
    });
  }, []);

  const finished = status !== undefined && TERMINAL.includes(status);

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
        navigator.vibrate(kind === "called" ? [400, 150, 400, 150, 400] : [250]);
      }
      if (!enabled) return;
      const ctx = ensureContext();
      if (!ctx) return;

      stopRepeat();
      const notes =
        kind === "called"
          ? [784, 988, 1175, 1568, 1175, 1568]
          : kind === "next"
            ? [659, 880, 659, 880]
            : [659, 880];
      playTones(ctx, notes);

      // The early heads-up chimes once and does not repeat.
      if (kind === "soon") return;

      // "called" repeats longer and more often; "next" repeats twice.
      const maxRounds = kind === "called" ? 6 : 2;
      const everyMs = kind === "called" ? 4500 : 3500;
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

    if (becameNext) {
      queueMicrotask(() => fire("next"));
      return;
    }

    const becameSoon =
      status === "WAITING" &&
      patientsAhead !== undefined &&
      patientsAhead > 0 &&
      patientsAhead <= SOON_AHEAD &&
      before.ahead !== undefined &&
      before.ahead > SOON_AHEAD;

    if (becameSoon) queueMicrotask(() => fire("soon"));
  }, [status, patientsAhead, fire]);

  useEffect(() => stopRepeat, [stopRepeat]);

  // The visit is finished: end background alerts automatically.
  useEffect(() => {
    if (status && TERMINAL.includes(status)) {
      void disablePush();
      queueMicrotask(() => setBackground(false));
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
    void enablePush(patientRef).then((ok) => setBackground(ok));
  }, [enabled, allowed, patientRef, finished]);

  // Patient taps Allow (or Turn on): unlock sound and ask for notifications.
  const allow = () => {
    localStorage.setItem(ALLOW_KEY, "1");
    localStorage.removeItem(MUTE_KEY);
    setAllowed(true);
    setEnabled(true);
    const ctx = ensureContext();
    if (ctx) playTones(ctx, [659, 880]); // confirmation chime

    if (patientRef) {
      void enablePush(patientRef).then((ok) => setBackground(ok));
    }
  };

  const turnOff = () => {
    stopRepeat();
    localStorage.setItem(MUTE_KEY, "1");
    void disablePush();
    setBackground(false);
    setEnabled(false);
  };

  const notNow = () => {
    sessionStorage.setItem(LATER_KEY, "1");
    setLater(true);
  };

  const dismiss = () => {
    stopRepeat();
    setAlert(null);
  };

  return {
    enabled,
    allowed,
    later,
    background,
    needsInstall,
    audioReady,
    allow,
    turnOff,
    notNow,
    alert,
    dismiss,
    ahead: patientsAhead,
  };
}

export function TurnAlertBanner({
  enabled,
  allowed,
  later,
  background,
  needsInstall,
  allow,
  turnOff,
  notNow,
  alert,
  dismiss,
  ahead,
}: ReturnType<typeof useTurnAlert>) {
  const { t } = useI18n();

  const active = enabled && allowed;
  const showPrompt = enabled && !allowed && !later;

  return (
    <div className="space-y-2">
      {alert && (
        <div
          role="alert"
          className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${
            alert === "called"
              ? "animate-pulse bg-green-600 text-white"
              : alert === "next"
                ? "bg-amber-100 text-amber-900"
                : "bg-blue-50 text-blue-900"
          }`}
        >
          <BellRing className="h-5 w-5 shrink-0" />
          <p className="flex-1">
            {alert === "called"
              ? t("alertCalled")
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

      {showPrompt && (
        <section
          aria-labelledby="alert-prompt-title"
          className="rounded-2xl border border-medical-blue/20 bg-white p-4 shadow-sm"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-medical-blue-light text-medical-blue-dark">
              <BellRing className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3
                id="alert-prompt-title"
                className="text-sm font-semibold text-gray-900"
              >
                {t("alertPromptTitle")}
              </h3>
              <p className="mt-0.5 text-xs leading-5 text-gray-500">
                {t("alertPromptBody")}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={allow}
              className="rounded-xl bg-medical-blue px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-medical-blue-dark"
            >
              {t("alertAllow")}
            </button>
            <button
              type="button"
              onClick={notNow}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm font-semibold text-gray-600 transition hover:bg-gray-50"
            >
              {t("alertLater")}
            </button>
          </div>
        </section>
      )}

      {!showPrompt && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-gray-50 px-3 py-2 text-xs">
          <span
            className={`flex items-center gap-1.5 font-semibold ${
              active ? "text-green-700" : "text-gray-500"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {active
              ? t("alertsOn")
              : enabled
                ? t("alertsPhoneOff")
                : t("alertsOff")}
          </span>
          <button
            type="button"
            onClick={active ? turnOff : allow}
            className="font-semibold text-medical-blue hover:underline"
          >
            {active ? t("alertTurnOff") : t("alertTurnOn")}
          </button>
        </div>
      )}

      {needsInstall && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
          {t("iosHint")}
        </p>
      )}
      {active && !needsInstall && (
        <p className="text-center text-xs text-gray-400">
          {background ? t("bgOn") : t("bgOff")}
        </p>
      )}
    </div>
  );
}
