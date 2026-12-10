import { cn } from "@/lib/utils";

export function Page({
  children,
  className,
  narrow = false,
}: {
  children: React.ReactNode;
  className?: string;
  narrow?: boolean;
}) {
  return (
    <div className={cn("mx-auto w-full px-4 py-8 sm:px-6 sm:py-10", narrow ? "max-w-lg" : "max-w-5xl", className)}>
      {children}
    </div>
  );
}
