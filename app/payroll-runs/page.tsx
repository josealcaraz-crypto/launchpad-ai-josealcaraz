"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Upload, Receipt, Loader2, Play, RefreshCw } from "lucide-react";

type PayrollRun = {
  id: string;
  run_number: number;
  file_name: string;
  status: string;
  record_count: number;
  error_count: number;
  pay_date: string | null;
  created_at: string;
};

const STATUS_STYLES: Record<string, string> = {
  uploaded: "bg-blue-100 text-blue-700",
  reconciled: "bg-emerald-100 text-emerald-700",
  error: "bg-red-100 text-red-700",
};

export default function PayrollRunsPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [reconciling, setReconciling] = useState<string | null>(null);
  const [runNumber, setRunNumber] = useState(2);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const fetchRuns = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/payroll/runs/upload");
    const json = await res.json();
    if (json.success) {
      setRuns(json.data ?? []);
      const nextRun = Math.max(2, (json.data?.length ?? 0) + 2);
      setRunNumber(Math.min(nextRun, 5));
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetchRuns(); }, [fetchRuns]);

  const handleFile = async (file: File) => {
    if (!file.name.endsWith(".csv")) { setError("Please upload a CSV file."); return; }
    setError(""); setSuccessMsg(""); setUploading(true);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("runNumber", String(runNumber));
    const res = await fetch("/api/payroll/runs/upload", { method: "POST", body: fd });
    const json = await res.json();
    setUploading(false);
    if (!json.success) { setError(json.error); return; }
    setSuccessMsg(`Run ${runNumber} uploaded — ${json.recordCount} records.`);
    fetchRuns();
  };

  const handleReconcile = async (runId: string, runNum: number) => {
    setReconciling(runId);
    setError("");
    const res = await fetch("/api/payroll/reconcile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId }),
    });
    const json = await res.json();
    setReconciling(null);
    if (!json.success) { setError(json.error); return; }
    setSuccessMsg(`Run ${runNum} reconciled — ${json.issueCount} issue(s) found.`);
    fetchRuns();
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold heading-gradient-text">Payroll Runs</h1>
          <p className="text-muted-foreground mt-1">Upload Runs 2–5 and run reconciliation on each.</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchRuns}><RefreshCw className="h-3.5 w-3.5 mr-1.5" />Refresh</Button>
      </div>

      {runs.length < 4 && (
        <Card
          className={`module-card border-2 border-dashed transition-colors ${dragging ? "border-primary bg-primary/5" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <CardContent className="flex items-center gap-4 py-6">
            <div className="rounded-full bg-primary/10 p-3"><Upload className="h-5 w-5 text-primary" /></div>
            <div className="flex-1">
              <p className="font-medium text-sm">Upload payroll_run_0{runNumber}.csv</p>
              <p className="text-xs text-muted-foreground">Run {runNumber} of 5</p>
            </div>
            {uploading
              ? <Button disabled size="sm"><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Uploading…</Button>
              : <Button size="sm" onClick={() => fileInputRef.current?.click()}>Choose File</Button>}
            <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
          </CardContent>
          {(error || successMsg) && (
            <CardContent className="pt-0 pb-4">
              {error && <p className="text-sm text-red-500">{error}</p>}
              {successMsg && <p className="text-sm text-emerald-600 font-medium">{successMsg}</p>}
            </CardContent>
          )}
        </Card>
      )}

      <Card className="module-card">
        <CardHeader className="flex flex-row items-center gap-2 pb-3">
          <Receipt className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">Uploaded Runs ({runs.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 text-muted-foreground animate-spin" /></div>
          ) : runs.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">No runs uploaded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    {["Run", "File", "Records", "Issues", "Status", "Actions"].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {runs.map((run) => (
                    <tr key={run.id} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-4 py-2.5 font-semibold">Run {run.run_number}</td>
                      <td className="px-4 py-2.5 text-muted-foreground text-xs">{run.file_name}</td>
                      <td className="px-4 py-2.5">{run.record_count ?? "—"}</td>
                      <td className="px-4 py-2.5">
                        {run.error_count != null
                          ? <span className={run.error_count > 0 ? "text-red-600 font-semibold" : "text-emerald-600"}>{run.error_count}</span>
                          : "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[run.status] ?? "bg-gray-100 text-gray-600"}`}>
                          {run.status}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">
                        {run.status === "uploaded" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleReconcile(run.id, run.run_number)}
                            disabled={reconciling === run.id}
                            className="h-7 text-xs"
                          >
                            {reconciling === run.id
                              ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />Running…</>
                              : <><Play className="h-3 w-3 mr-1" />Reconcile</>}
                          </Button>
                        )}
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
