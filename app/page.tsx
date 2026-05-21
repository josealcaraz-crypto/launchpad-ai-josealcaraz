import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
  FileText, Users, ArrowLeftRight, Receipt,
  AlertTriangle, ClipboardList, Bot, ChevronRight,
} from "lucide-react";

const modules = [
  { label: "Plan Details",          href: "/plan",            icon: FileText,       description: "Upload plan PDF and review AI-extracted fields." },
  { label: "Participants",          href: "/participants",    icon: Users,          description: "Upload census CSV and normalize participant records." },
  { label: "Payroll Mapping",       href: "/payroll-mapping", icon: ArrowLeftRight, description: "Upload Run 1 and approve AI-suggested column mapping." },
  { label: "Payroll Runs",          href: "/payroll-runs",    icon: Receipt,        description: "Upload Runs 2–5 and run reconciliation on each." },
  { label: "Reconciliation Issues", href: "/issues",          icon: AlertTriangle,  description: "Review detected issues and approve or reject fixes." },
  { label: "Audit Trail",           href: "/audit",           icon: ClipboardList,  description: "Full chronological log of every agent and user action." },
  { label: "AI Assistant",          href: "/assistant",       icon: Bot,            description: "Ask questions about the onboarding — answered with live data." },
];

export default function HomePage() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Acme Robotics, Inc.</h1>
        <p className="text-muted-foreground mt-1">401(k) Plan Onboarding — ForUsAll</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {modules.map(({ label, href, icon: Icon, description }) => (
          <Link key={href} href={href} className="group">
            <Card className="h-full transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  {label}
                </CardTitle>
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">pending</Badge>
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
