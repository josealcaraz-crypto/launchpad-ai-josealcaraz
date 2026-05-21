"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  FileText,
  Users,
  ArrowLeftRight,
  Receipt,
  AlertTriangle,
  ClipboardList,
  Bot,
} from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { label: "Home",                  href: "/",                icon: Home },
  { label: "Plan Details",          href: "/plan",            icon: FileText },
  { label: "Participants",          href: "/participants",    icon: Users },
  { label: "Payroll Mapping",       href: "/payroll-mapping", icon: ArrowLeftRight },
  { label: "Payroll Runs",          href: "/payroll-runs",    icon: Receipt },
  { label: "Reconciliation Issues", href: "/issues",          icon: AlertTriangle },
  { label: "Audit Trail",           href: "/audit",           icon: ClipboardList },
  { label: "AI Assistant",          href: "/assistant",       icon: Bot },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-60 shrink-0 border-r bg-card flex flex-col h-full">
      <div className="px-5 py-6 border-b">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">LaunchPad AI</p>
        <p className="text-sm font-medium">Acme Robotics Onboarding</p>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1">
        {nav.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
              pathname === href
                ? "bg-primary text-primary-foreground font-medium"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
