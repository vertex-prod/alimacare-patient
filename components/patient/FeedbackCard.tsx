"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** One-tap 1-5 rating shown after a completed visit. */
export function FeedbackCard({
  patientId,
  alreadySent,
}: {
  patientId: string;
  alreadySent: boolean;
}) {
  const { t } = useI18n();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(alreadySent);
  const [error, setError] = useState<string | null>(null);

  if (done) {
    return (
      <p className="rounded-xl bg-green-50 p-3 text-center text-sm font-medium text-green-800">
        {t("fbThanks")}
      </p>
    );
  }

  const submit = async () => {
    if (!rating) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/patient/${encodeURIComponent(patientId)}/feedback`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ rating, comment }),
        }
      );
      // 409 means feedback was already recorded for this visit.
      if (!response.ok && response.status !== 409) throw new Error();
      setDone(true);
    } catch {
      setError(t("fbFail"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 text-center">
      <p className="text-sm font-semibold text-gray-900">{t("fbTitle")}</p>
      <div className="mt-2 flex justify-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={t("fbStars", { n })}
            aria-pressed={rating === n}
            className="rounded p-1"
          >
            <Star
              className={`h-8 w-8 ${
                n <= rating
                  ? "fill-amber-400 text-amber-400"
                  : "text-gray-300"
              }`}
            />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <>
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t("fbPlaceholder")}
            className="mt-3 w-full rounded-xl border border-gray-200 p-2 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="mt-2 w-full rounded-xl bg-medical-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-medical-blue-dark disabled:opacity-60"
          >
            {t("fbSubmit")}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
