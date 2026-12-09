import { Logo } from "@/components/ui/Logo";

function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-gray-200/80 ${className}`} />;
}

/**
 * Loading placeholder shaped like the ticket status card, so the page does not
 * jump when the real data arrives.
 */
export function StatusSkeleton({
  label = "Loading patient status…",
}: {
  label?: string;
}) {
  return (
    <main className="min-h-dvh flex items-center justify-center px-4 py-12">
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="w-full max-w-lg space-y-5"
      >
        <div className="flex items-center justify-center gap-2.5">
          <Logo className="h-9 w-9 animate-pulse" />
          <span className="text-lg font-semibold tracking-tight text-gray-900">
            AlimaCare
          </span>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col items-center gap-2">
            <Bar className="h-6 w-48" />
            <Bar className="h-4 w-36" />
          </div>

          <div className="mt-6 space-y-3">
            <Bar className="h-12 w-full" />
            <Bar className="h-12 w-full" />
            <Bar className="h-12 w-full" />
            <div className="grid grid-cols-2 gap-3">
              <Bar className="h-20" />
              <Bar className="h-20" />
              <Bar className="h-16" />
              <Bar className="h-16" />
            </div>
          </div>
        </div>

        <p className="text-center text-sm text-gray-500">{label}</p>
      </div>
    </main>
  );
}
