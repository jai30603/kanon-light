import { Button } from "@/components/ui/button";
import {
  Layers,
  Database,
  ShieldCheck,
  Palette,
  Terminal,
  Compass,
} from "lucide-react";

export default function HomePage() {
  const stackItems = [
    {
      name: "Next.js App Router",
      detail: "v16 (React 19, TS strict)",
      icon: Layers,
    },
    {
      name: "Supabase",
      detail: "@supabase/ssr + Auth & Postgres",
      icon: ShieldCheck,
    },
    {
      name: "Drizzle ORM",
      detail: "Drizzle Kit migrations & schema",
      icon: Database,
    },
    {
      name: "Tailwind CSS + shadcn",
      detail: "Design Tokens (0 raw hex)",
      icon: Palette,
    },
  ];

  const tokenSamples = [
    {
      label: "Background",
      var: "#08090D",
      class: "bg-background border-border",
    },
    { label: "Surface", var: "#101217", class: "bg-surface border-border" },
    { label: "Surface-2", var: "#15171D", class: "bg-surface-2 border-border" },
    { label: "Elevated", var: "#1A1D24", class: "bg-elevated border-border" },
    { label: "Primary", var: "#8B5CF6", class: "bg-primary text-white" },
    {
      label: "Cyan",
      var: "#06B6D4",
      class: "bg-cyan text-black font-semibold",
    },
    {
      label: "Amber",
      var: "#F59E0B",
      class: "bg-amber text-black font-semibold",
    },
    {
      label: "Success",
      var: "#22C55E",
      class: "bg-success text-black font-semibold",
    },
    { label: "Danger", var: "#EF4444", class: "bg-danger text-white" },
  ];

  return (
    <div className="bg-background text-text w-full flex-1">
      {/* Hero / Header Section */}
      <section className="border-border bg-surface/50 border-b px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-5xl">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <span className="border-border bg-surface-2 text-cyan inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border px-2.5 py-1 font-mono text-xs">
              <span className="bg-cyan h-1.5 w-1.5 animate-pulse rounded-full" />
              PHASE 0: SETUP COMPLETE
            </span>
            <span className="border-border bg-surface-2 text-text-secondary rounded-[var(--radius-button)] border px-2.5 py-1 font-mono text-xs">
              Strict TypeScript • Drizzle • Supabase SSR
            </span>
          </div>

          <h1 className="text-text text-4xl font-bold tracking-tight sm:text-5xl">
            Kanon Light
          </h1>
          <p className="text-text-secondary mt-3 max-w-2xl text-base leading-relaxed">
            A social web app for anime, manga, and manhwa enthusiasts. Built
            with a dark, dense, cinematic design language and strict design
            tokens.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button variant="default" size="default">
              <Terminal className="h-4 w-4" />
              Stack Initialized
            </Button>
            <Button variant="secondary" size="default">
              <Compass className="h-4 w-4" />
              Phase 0 Scaffold
            </Button>
          </div>
        </div>
      </section>

      {/* Main Grid: Architecture & Design System */}
      <section className="px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-8">
          {/* Stack Confirmation Grid */}
          <div>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-muted font-mono text-xs tracking-wider uppercase">
                Core Stack & Infrastructure
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {stackItems.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.name}
                    className="border-border bg-surface flex flex-col justify-between rounded-[var(--radius-card)] border p-4"
                  >
                    <div className="mb-2 flex items-center gap-3">
                      <div className="bg-surface-2 border-border text-primary flex h-8 w-8 items-center justify-center rounded-[var(--radius-button)] border">
                        <Icon className="h-4 w-4" />
                      </div>
                      <h3 className="text-text text-sm font-semibold">
                        {item.name}
                      </h3>
                    </div>
                    <p className="text-text-secondary font-mono text-xs">
                      {item.detail}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Design Tokens Verification */}
          <div className="border-border bg-surface rounded-[var(--radius-panel)] border p-6">
            <div className="mb-4">
              <h2 className="text-text text-sm font-semibold">
                Design Token Architecture
              </h2>
              <p className="text-text-secondary mt-1 text-xs">
                Zero raw hex in UI components. Built with CSS variables and
                Tailwind tokens.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
              {tokenSamples.map((token) => (
                <div
                  key={token.label}
                  className="border-border bg-surface-2 space-y-2 rounded-[var(--radius-card)] border p-3"
                >
                  <div
                    className={`flex h-7 w-full items-center justify-center rounded-[var(--radius-button)] border text-[10px] ${token.class}`}
                  >
                    {token.var}
                  </div>
                  <div className="flex flex-col">
                    <span className="text-text text-xs font-medium">
                      {token.label}
                    </span>
                    <span className="text-muted font-mono text-[11px]">
                      {token.var}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-border text-muted mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-xs">
              <div className="flex items-center gap-4">
                <span>
                  Radii: Button/Input:{" "}
                  <code className="text-text-secondary">6px</code>
                </span>
                <span>
                  Card: <code className="text-text-secondary">8px</code>
                </span>
                <span>
                  Panel: <code className="text-text-secondary">10px</code>
                </span>
              </div>
              <span className="text-success font-mono">Tokens Verified ✓</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
