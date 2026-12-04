import { useId } from "react";

/** AlimaCare logo mark: a shield with a medical cross. */
export function Logo({ className = "h-10 w-10" }: { className?: string }) {
  const gradientId = useId();

  return (
    <svg
      viewBox="0 0 512 512"
      className={className}
      role="img"
      aria-label="AlimaCare"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1e40af" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${gradientId})`} />
      <path
        d="M256 84 392 134v108c0 86-54 146-136 186C174 388 120 328 120 242V134Z"
        fill="#fff"
        fillOpacity=".14"
        stroke="#fff"
        strokeOpacity=".55"
        strokeWidth="10"
        strokeLinejoin="round"
      />
      <path d="M234 168h44a10 10 0 0 1 10 10v46h56a10 10 0 0 1 10 10v44a10 10 0 0 1-10 10h-56v46a10 10 0 0 1-10 10h-44a10 10 0 0 1-10-10v-46h-56a10 10 0 0 1-10-10v-44a10 10 0 0 1 10-10h56v-46a10 10 0 0 1 10-10Z" fill="#fff" />
    </svg>
  );
}
