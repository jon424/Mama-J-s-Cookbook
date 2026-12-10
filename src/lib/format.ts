const BANDS = ["#c46a45", "#6e7d55", "#c8963e", "#7d5b6a", "#3f5e6b"] as const;

export function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  const letters = parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
  return letters || "?";
}

export function bandColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash + char.charCodeAt(0)) % BANDS.length;
  return BANDS[hash] ?? BANDS[0];
}
