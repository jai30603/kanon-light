"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  Film,
  AlertTriangle,
  Trash2,
  Newspaper,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
} from "lucide-react";

import { BrandMark } from "@/components/ui/brand-mark";

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/catalog", label: "Catalog", icon: Film },
  { href: "/admin/reports", label: "Reports", icon: AlertTriangle },
  { href: "/admin/content", label: "Content", icon: Trash2 },
  { href: "/admin/news", label: "News", icon: Newspaper },
  { href: "/admin/safety", label: "Safety", icon: ShieldCheck },
  { href: "/admin/growth", label: "Growth", icon: TrendingUp },
  { href: "/admin/academy", label: "Academy", icon: GraduationCap },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="border-border bg-surface flex flex-wrap items-center gap-1 border-b px-4 py-2 sm:px-6">
      <div className="border-border/60 mr-4 flex items-center gap-2.5 border-r py-1 pr-3">
        <BrandMark size={20} />
        <span className="font-heading text-text text-xs font-bold tracking-wider uppercase">
          Admin Console
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1">
        {NAV_ITEMS.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                isActive
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted hover:text-text hover:bg-surface-2"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
