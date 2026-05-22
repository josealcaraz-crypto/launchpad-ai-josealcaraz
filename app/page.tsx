import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  FileText, Users, ArrowLeftRight, Receipt,
  AlertTriangle, ClipboardList, Bot, ChevronRight,
} from "lucide-react";
import { supabase } from "@/lib/supabase";

async function getDashboardStatus() {
  const [
    { count: planCount },
    { count: participantCount },
    { count: mappingCount },
    { count: runCount },
    { count: openIssueCount },
    { count: auditCount },
  ] = await Promise.all([
    supabase.from("plans").select("*", { count: "exact", head: true }),
    supabase.from("participants").select("*", { count: "exact", head: true }),
    supabase.from("payroll_mappings").select("*", { count: "exact", head: true }).eq("approved", true),
    supabase.from("payroll_runs").select("*", { count: "exact", head: true }),
    supabase.from("reconciliation_issues").select("*", { count: "exact", head: true }).eq("status", "open"),
    supabase.from("audit_logs").select("*", { count: "exact", head: true }),
  ]);
  return { planCount, participantCount, mappingCount, runCount, openIssueCount, auditCount };
}

function statusBadge(done: boolean, label: string) {
  return done
    ? <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs">{label}</Badge>
    : <Badge variant="secondary" className="text-xs">pending</Badge>;
}

export default async function HomePage() {
  const { planCount, participantCount, mappingCount, runCount, openIssueCount, auditCount } =
    await getDashboardStatus();

  const modules = [
    {
      label: "Plan Details",
      href: "/plan",
      icon: FileText,
      description: "Upload plan PDF and review AI-extracted fields.",
      badge: statusBadge((planCount ?? 0) > 0, "uploaded"),
    },
    {
      label: "Participants",
      href: "/participants",
      icon: Users,
      description: "Upload census CSV and normalize participant records.",
      badge: statusBadge((participantCount ?? 0) > 0, `${participantCount} records`),
    },
    {
      label: "Payroll Mapping",
      href: "/payroll-mapping",
      icon: ArrowLeftRight,
      description: "Upload Run 1 and approve AI-suggested column mapping.",
      badge: statusBadge((mappingCount ?? 0) > 0, "approved"),
    },
    {
      label: "Payroll Runs",
      href: "/payroll-runs",
      icon: Receipt,
      description: "Upload Runs 2–5 and run reconciliation on each.",
      badge: statusBadge((runCount ?? 0) > 0, `${runCount} run${runCount !== 1 ? "s" : ""}`),
    },
    {
      label: "Reconciliation Issues",
      href: "/issues",
      icon: AlertTriangle,
      description: "Review detected issues and approve or reject fixes.",
      badge: (openIssueCount ?? 0) > 0
        ? <Badge className="bg-red-100 text-red-700 border-0 text-xs">{openIssueCount} open</Badge>
        : <Badge variant="secondary" className="text-xs">no issues</Badge>,
    },
    {
      label: "Audit Trail",
      href: "/audit",
      icon: ClipboardList,
      description: "Full chronological log of every agent and user action.",
      badge: statusBadge((auditCount ?? 0) > 0, `${auditCount} entries`),
    },
    {
      label: "AI Assistant",
      href: "/assistant",
      icon: Bot,
      description: "Ask questions about the onboarding — answered with live data.",
      badge: <Badge className="bg-purple-100 text-purple-700 border-0 text-xs">ready</Badge>,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold heading-gradient-text">Acme Robotics, Inc.</h1>
        <p className="text-muted-foreground mt-1">401(k) Plan Onboarding — ForUsAll</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {modules.map(({ label, href, icon: Icon, description, badge }) => (
          <Link key={href} href={href} className="group">
            <Card className="h-full module-card">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  {label}
                </CardTitle>
                <div className="flex items-center gap-2">
                  {badge}
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">{description}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
