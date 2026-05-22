"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle, XCircle, RefreshCw, Loader2 } from "lucide-react";

type Fix = {
  id: string;
  fix_description: string;
  field_name: string;
  current_value: string;
  proposed_value: string;
  approved: boolean | null;
};

type Issue = {
  id: string;
  employee_id: string;
  issue_type: string;
  severity: string;
  field_name: string;
  detected_value: string;
  expected_value: string;
  explanation: string;
  status: string;
  payroll_runs: { run_number: number } | null;
  suggested_fixes: Fix[];
};

const SEVERITY_STYLES: Record<string, string> = {
  error: "bg-red-100 text-red-700",
  warning: "bg-amber-100 text-amber-700",
};

const STATUS_STYLES: Record<string, string> = {
  open: "bg-orange-100 text-orange-700",
  resolved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-gray-100 text-gray-600",
};

export default function IssuesPage() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/issues");
    const json = await res.json();
    if (json.success) setIssues(json.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchIssues(); }, [fetchIssues]);

  const handleApprove = async (issue: Issue) => {
    const fix = issue.suggested_fixes[0];
    if (!fix) return;
    setActing(issue.id);
    const res = await fetch(`/api/issues/${issue.id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixId: fix.id }),
    });
    const json = await res.json();
    setActing(null);
    if (json.success) { setMsg("Fix approved and applied."); fetchIssues(); }
  };

  const handleReject = async (issue: Issue) => {
    const fix = issue.suggested_fixes[0];
    if (!fix) return;
    setActing(issue.id);
    const res = await fetch(`/api/issues/${issue.id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixId: fix.id }),
    });
    const json = await res.json();
    setActing(null);
    if (json.success) { setMsg("Fix rejected."); fetchIssues(); }
  };

  const open = issues.filter((i) => i.status === "open");
  const resolved = issues.filter((i) => i.status !== "open");

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold heading-gradient-text">Reconciliation Issues</h1>
          <p className="text-muted-foreground mt-1">Review detected issues and approve or reject suggested fixes.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchIssues}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh</Button>
      </div>

      {msg && <p className="text-sm text-emerald-600 font-medium">{msg}</p>}

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="h-8 w-8 text-muted-foreground animate-spin" /></div>
      ) : issues.length === 0 ? (
        <Card className="module-card">
          <CardContent className="flex flex-col items-center gap-3 py-16">
            <CheckCircle className="h-10 w-10 text-emerald-400" />
            <p className="font-semibold">No issues detected yet</p>
            <p className="text-sm text-muted-foreground">Upload and reconcile payroll runs to see issues here.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {open.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Open — {open.length}</h2>
              {open.map((issue) => (
                <Card key={issue.id} className="module-card">
                  <CardContent className="pt-4 pb-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                        <div>
                          <p className="font-semibold text-sm">{issue.employee_id} — {issue.issue_type.replace(/_/g, " ")}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{issue.explanation}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLES[issue.severity] ?? ""}`}>{issue.severity}</span>
                        {issue.payroll_runs && <span className="text-xs text-muted-foreground">Run {issue.payroll_runs.run_number}</span>}
                      </div>
                    </div>
                    {issue.suggested_fixes[0] && (
                      <div className="bg-muted/40 rounded-lg p-3 space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Suggested Fix</p>
                        <p className="text-sm">{issue.suggested_fixes[0].fix_description}</p>
                        <div className="flex gap-4 text-xs text-muted-foreground">
                          <span>Current: <span className="font-mono text-red-600">{issue.suggested_fixes[0].current_value}</span></span>
                          <span>→</span>
                          <span>Proposed: <span className="font-mono text-emerald-600">{issue.suggested_fixes[0].proposed_value}</span></span>
                        </div>
                        <div className="flex gap-2 pt-1">
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleApprove(issue)}
                            disabled={acting === issue.id}
                          >
                            {acting === issue.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <><CheckCircle className="h-3 w-3 mr-1" />Approve</>}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => handleReject(issue)}
                            disabled={acting === issue.id}
                          >
                            <XCircle className="h-3 w-3 mr-1" />Reject
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
          {resolved.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Resolved — {resolved.length}</h2>
              {resolved.map((issue) => (
                <Card key={issue.id} className="module-card opacity-60">
                  <CardContent className="pt-4 pb-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{issue.employee_id} — {issue.issue_type.replace(/_/g, " ")}</p>
                      <p className="text-xs text-muted-foreground">{issue.explanation}</p>
                    </div>
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[issue.status] ?? ""}`}>{issue.status}</span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
