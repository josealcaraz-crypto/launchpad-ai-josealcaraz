"use client";

import { useState, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Upload, ArrowLeftRight, CheckCircle, Loader2 } from "lucide-react";

type MappingRow = { source: string; mapped_to: string | null; confidence: string };

const CANONICAL = [
  "employee_id", "employee_name", "gross_compensation", "pre_tax_contrib",
  "roth_contrib", "employer_match", "loan_repayment", "pay_date", "employment_status", "ignored",
];

const CONFIDENCE_STYLES: Record<string, string> = {
  high: "bg-emerald-100 text-emerald-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-red-100 text-red-700",
};

export default function PayrollMappingPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "review" | "saved">("idle");
  const [mapping, setMapping] = useState<MappingRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith(".csv")) { setError("Please upload a CSV file."); return; }
    setError("");
    setFileName(file.name);
    setStatus("loading");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/payroll/map", { method: "POST", body: fd });
    const json = await res.json();
    if (!json.success) { setError(json.error); setStatus("idle"); return; }
    setMapping(json.data);
    setStatus("review");
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const updateMapping = (idx: number, mapped_to: string) => {
    setMapping((prev) => prev.map((row, i) => i === idx ? { ...row, mapped_to: mapped_to === "ignored" ? null : mapped_to } : row));
  };

  const handleApprove = async () => {
    setSaving(true);
    const res = await fetch("/api/payroll/map/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mapping }),
    });
    const json = await res.json();
    setSaving(false);
    if (!json.success) { setError(json.error); return; }
    setStatus("saved");
  };

  if (status === "saved") {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold heading-gradient-text">Payroll Mapping</h1>
          <p className="text-muted-foreground mt-1">Upload Run 1 and approve AI-suggested column mapping.</p>
        </div>
        <Card className="module-card">
          <CardContent className="flex flex-col items-center gap-3 py-12">
            <CheckCircle className="h-10 w-10 text-emerald-500" />
            <p className="font-semibold text-lg">Mapping approved</p>
            <p className="text-sm text-muted-foreground">This mapping will be applied to all subsequent payroll runs.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold heading-gradient-text">Payroll Mapping</h1>
        <p className="text-muted-foreground mt-1">Upload Payroll Run 1 and approve the AI-suggested column mapping.</p>
      </div>

      {(status === "idle") && (
        <Card
          className={`module-card border-2 border-dashed transition-colors ${dragging ? "border-primary bg-primary/5" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <CardContent className="flex flex-col items-center gap-4 py-16">
            <div className="rounded-full bg-primary/10 p-4"><Upload className="h-8 w-8 text-primary" /></div>
            <div className="text-center">
              <p className="font-semibold">Drop payroll_run_01.csv here</p>
              <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
            </div>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>Choose File</Button>
            <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
            {error && <p className="text-sm text-red-500">{error}</p>}
          </CardContent>
        </Card>
      )}

      {status === "loading" && (
        <Card className="module-card">
          <CardContent className="flex flex-col items-center gap-4 py-16">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="font-semibold">Analyzing column headers…</p>
          </CardContent>
        </Card>
      )}

      {status === "review" && (
        <>
          <Card className="module-card">
            <CardHeader className="flex flex-row items-center gap-2 pb-3">
              <ArrowLeftRight className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Column Mapping — {fileName}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    {["CSV Column", "Maps To", "Confidence"].map((h) => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wide">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {mapping.map((row, i) => (
                    <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-2.5 font-mono text-xs">{row.source}</td>
                      <td className="px-4 py-2.5">
                        <Select value={row.mapped_to ?? "ignored"} onValueChange={(v: string | null) => updateMapping(i, v ?? "ignored")}>
                          <SelectTrigger className="h-7 text-xs w-48">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {CANONICAL.map((c) => (
                              <SelectItem key={c} value={c} className="text-xs">{c}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${CONFIDENCE_STYLES[row.confidence] ?? "bg-gray-100 text-gray-700"}`}>
                          {row.confidence}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-3">
            <Button onClick={handleApprove} disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Approve Mapping"}
            </Button>
            <Button variant="outline" onClick={() => setStatus("idle")}>Re-upload</Button>
          </div>
        </>
      )}
    </div>
  );
}
