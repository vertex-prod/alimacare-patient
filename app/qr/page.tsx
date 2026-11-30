"use client";

import { useState, useSyncExternalStore } from "react";
import { Printer } from "lucide-react";
import { TicketQr } from "@/components/patient/TicketQr";

// Poster page for the hospital entrance: scanning the QR opens the patient form.
export default function RegistrationQrPage() {
  // Hydration-safe origin: "" on the server, window origin in the browser.
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const [override, setOverride] = useState<string | null>(null);
  const base = override ?? origin;
  const target = base ? `${base.replace(/\/+$/, "")}/patient` : "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">
          Scan to register
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Point your phone camera at the QR code to open the AlimaCare patient
          form.
        </p>
      </div>

      <div className="rounded-3xl border border-gray-200 bg-white p-4 shadow-sm">
        <TicketQr value={target} size={260} />
      </div>

      <p className="break-all font-mono text-xs text-gray-500">{target}</p>

      <div className="w-full space-y-2 print:hidden">
        <label className="block text-left text-xs font-semibold text-gray-600">
          Website address encoded in the QR
          <input
            value={base}
            onChange={(e) => setOverride(e.target.value.trim())}
            placeholder="https://your-alimacare-site.com"
            className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm"
          />
        </label>
        <p className="text-left text-xs text-gray-400">
          Use your public website address. A phone cannot open
          &ldquo;localhost&rdquo;.
        </p>
        <button
          onClick={() => window.print()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-medical-blue px-5 py-3 text-sm font-semibold text-white hover:bg-medical-blue-dark"
        >
          <Printer className="h-4 w-4" /> Print poster
        </button>
      </div>
    </main>
  );
}
