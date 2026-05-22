"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClipboardList, RefreshCw, Loader2 } from "lucide-react";

type AuditEntry = {
  id: string;
  timestamp: string;
  actor_type: string;
  actor_name: string;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  reason: string | null;
  status: string | null;
};

const ACTION_COLORS: Record<string, string> = {
  FILE_UPLOADED: "bg-blue-100 text-blue-700",
  PLAN_EXTRACTED: "bg-purple-100 text-purple-700",
  FIELD_UPDATED: "bg-indigo-100 text-indigo-700",
  PARTICIPANTS_IMPORTED: "bg-teal-100 text-teal-700",
  MAPPING_SUGGESTED: "bg-amber-100 text-amber-700",
  MAPPING_APPROVED: "bg-lime-100 text-lime-700",
  PAYROLL_VALIDATED: "bg-cyan-100 text-cyan-700",
  ISSUE_CREATED: "bg-orange-100 text-orange-700",
  FIX_SUGGESTED: "bg-yellow-100 text-yellow-700",
  FIX_APPROVED: "bg-emerald-100 text-emerald-700",
  FIX_REJECTED: "bg-red-100 text-red-700",
  FIX_APPLIED: "bg-green-100 text-green-700",
  CHAT_QUESTION_ASKED: "bg-pink-100 text-pink-700",
};

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/audit");
    const json = await res.json();
    if (json.success) setLogs(json.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold heading-gradient-text">Audit Trail</h1>
          <p className="text-muted-foreground mt-1">Every agent and user action, in order.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchLogs}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh</Button>
      </div>

      <Card className="module-card">
        <CardHeader className="flex flex-row items-center gap-2 pb-3">
          <ClipboardList className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">Activity Log ({logs.length} entries)</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 text-muted-foreground animate-spin" /></div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">No activity yet — actions will appear here as you use the app.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    {["Timestamp", "Actor", "Action", "Entity", "Reason", "Status"].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.map((entry) => (
                    <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-xs">{entry.actor_name}</div>
                        <div className="text-xs text-muted-foreground capitalize">{entry.actor_type}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ACTION_COLORS[entry.action] ?? "bg-gray-100 text-gray-700"}`}>
                          {entry.action}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground">{entry.entity_type}{entry.entity_id ? ` #${entry.entity_id.slice(0, 8)}` : ""}</td>
                      <td className="px-4 py-2.5 text-xs text-muted-foreground max-w-xs truncate">{entry.reason}</td>
                      <td className="px-4 py-2.5">
                        {entry.status && <Badge variant="secondary" className="text-xs capitalize">{entry.status}</Badge>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
