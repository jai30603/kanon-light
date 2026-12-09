import { BrandLogo } from "@/components/ui/brand-logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative flex min-h-[calc(100vh-8rem)] w-full items-center justify-center overflow-hidden px-4 py-12">
      {/* Soft brand orbs behind the card */}
      <div
        aria-hidden="true"
        className="bg-gradient-brand animate-float pointer-events-none absolute top-[12%] left-1/2 h-72 w-72 -translate-x-[110%] rounded-full opacity-25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="bg-accent-3 animate-float pointer-events-none absolute right-1/2 bottom-[8%] h-64 w-64 translate-x-[120%] rounded-full opacity-20 blur-3xl [animation-delay:-3s]"
      />
      <div className="animate-fade-up relative w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="lg" withTagline href="/" />
        </div>

        {/* Card Container: gradient hairline on top */}
        <div className="glass-strong glow-soft relative rounded-[var(--radius-card)] border p-6 shadow-[inset_0_1px_0_var(--glass-highlight)] sm:p-8">
          <div
            aria-hidden="true"
            className="bg-gradient-brand absolute inset-x-8 top-0 h-px opacity-70"
          />
          {children}
        </div>
      </div>
    </div>
  );
}
