export function safeNext(value: FormDataEntryValue | string | null | undefined): string {
  if (typeof value !== "string") return "/recipes";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) {
    return "/recipes";
  }
  return value;
}
