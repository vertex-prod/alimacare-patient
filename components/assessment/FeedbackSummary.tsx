"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/Card";

interface Summary {
  total: number;
  average: number | null;
  departments: { department: string; count: number; average: number }[];
  recentComments: { rating: number; comment: string; createdAt: string }[];
}

const REFRESH_MS = 60_000;

/** Patient satisfaction at a glance: average rating and latest comments. */
export function FeedbackSummary() {
  const [summary, setSummary] = useState<Summary | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch("/api/feedback/summary", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as Summary;
        if (!cancelled) setSummary(data);
      } catch {
        // Feedback is optional; the dashboard works without it.
      }
    };

    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  if (!summary || summary.total === 0) return null;

  return (
    <Card className="p-4">
      <CardHeader
        title="Patient feedback"
        description={`${summary.total} rating${summary.total === 1 ? "" : "s"}`}
        action={
          <span className="flex items-center gap-1 text-lg font-bold text-gray-900">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            {summary.average?.toFixed(1)}
          </span>
        }
      />
      <ul className="mt-3 flex flex-wrap gap-2 text-xs">
        {summary.departments.map((d) => (
          <li key={d.department} className="rounded-full bg-gray-100 px-2.5 py-1 font-semibold text-gray-700">
            {d.department} · {d.average.toFixed(1)} ({d.count})
          </li>
        ))}
      </ul>
      {summary.recentComments.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm text-gray-600">
          {summary.recentComments.map((c) => (
            <li key={c.createdAt + c.comment} className="truncate">
              <span className="font-semibold text-amber-600">{c.rating}★</span> {c.comment}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
