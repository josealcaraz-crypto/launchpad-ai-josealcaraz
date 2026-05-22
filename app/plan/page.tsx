"use client";

import { useState, useCallback, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, FileText, CheckCircle, Loader2 } from "lucide-react";

type FieldResult = { value: string; confidence: number };
type Extracted = Record<string, FieldResult>;

const FIELD_LABELS: Record<string, string> = {
  company_name: "Company Name",
  ein: "EIN",
  plan_name: "Plan Name",
  plan_effective_date: "Plan Effective Date",
  eligibility_age: "Eligibility Age",
  eligibility_service: "Eligibility Service",
  entry_dates: "Entry Dates",
  auto_enrollment: "Auto Enrollment",
  auto_enrollment_rate: "Auto Enrollment Rate",
  auto_escalation: "Auto Escalation",
  auto_escalation_cap: "Auto Escalation Cap",
  employer_match: "Employer Match Formula",
  max_match_pct: "Max Match %",
  vesting_schedule: "Vesting Schedule",
  safe_harbor: "Safe Harbor",
  roth_available: "Roth Available",
  loans_allowed: "Loans Allowed",
  payroll_provider: "Payroll Provider",
  pay_frequency: "Pay Frequency",
};

function ConfidenceBadge({ score }: { score: number }) {
  if (score >= 80) return <Badge className="bg-emerald-100 text-emerald-700 border-0 text-xs">High</Badge>;
  if (score >= 50) return <Badge className="bg-amber-100 text-amber-700 border-0 text-xs">Medium</Badge>;
  return <Badge className="bg-red-100 text-red-700 border-0 text-xs">Low</Badge>;
}

export default function PlanPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "extracting" | "review" | "saved">("idle");
  const [extracted, setExtracted] = useState<Extracted>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [fileName, setFileName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFile = useCallback(async (file: File) => {
    if (!file.name.endsWith(".pdf")) { setError("Please upload a PDF file."); return; }
    setError("");
    setFileName(file.name);
    setStatus("extracting");
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/plan/extract", { method: "POST", body: fd });
    const json = await res.json();
    if (!json.success) { setError(json.error); setStatus("idle"); return; }
    setExtracted(json.data);
    setEdits(Object.fromEntries(Object.entries(json.data as Extracted).map(([k, v]) => [k, v.value])));
    setStatus("review");
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  const handleSave = async () => {
    setSaving(true);
    const res = await fetch("/api/plan/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields: edits, fileName, rawExtracted: extracted }),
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
          <h1 className="text-2xl font-bold heading-gradient-text">Plan Details</h1>
          <p className="text-muted-foreground mt-1">Upload plan PDF and review AI-extracted fields.</p>
        </div>
        <Card className="module-card">
          <CardContent className="pt-6 flex flex-col items-center gap-3 py-12">
            <CheckCircle className="h-10 w-10 text-emerald-500" />
            <p className="font-semibold text-lg">Plan saved successfully</p>
            <p className="text-sm text-muted-foreground">{fileName}</p>
            <Button variant="outline" onClick={() => setStatus("idle")} className="mt-2">Upload a different plan</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold heading-gradient-text">Plan Details</h1>
        <p className="text-muted-foreground mt-1">Upload plan PDF and review AI-extracted fields.</p>
      </div>

      {status === "idle" && (
        <Card
          className={`module-card border-2 border-dashed transition-colors ${dragging ? "border-primary bg-primary/5" : ""}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <CardContent className="flex flex-col items-center gap-4 py-16">
            <div className="rounded-full bg-primary/10 p-4">
              <Upload className="h-8 w-8 text-primary" />
            </div>
            <div className="text-center">
              <p className="font-semibold">Drop your plan PDF here</p>
              <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
            </div>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>Choose File</Button>
            <input ref={fileInputRef} type="file" accept=".pdf" className="hidden" onChange={onFileInput} />
            {error && <p className="text-sm text-red-500">{error}</p>}
          </CardContent>
        </Card>
      )}

      {status === "extracting" && (
        <Card className="module-card">
          <CardContent className="flex flex-col items-center gap-4 py-16">
            <Loader2 className="h-10 w-10 text-primary animate-spin" />
            <p className="font-semibold">Extracting plan fields…</p>
            <p className="text-sm text-muted-foreground">Claude is reading {fileName}</p>
          </CardContent>
        </Card>
      )}

      {status === "review" && (
        <>
          <Card className="module-card">
            <CardHeader className="flex flex-row items-center gap-2 pb-3">
              <FileText className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Extracted Fields — {fileName}</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Object.entries(FIELD_LABELS).map(([key, label]) => (
                <div key={key} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{label}</Label>
                    {extracted[key] && <ConfidenceBadge score={extracted[key].confidence} />}
                  </div>
                  <Input
                    value={edits[key] ?? ""}
                    onChange={(e) => setEdits((prev) => ({ ...prev, [key]: e.target.value }))}
                    className="text-sm h-8"
                    placeholder="Not found"
                  />
                </div>
              ))}
            </CardContent>
          </Card>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div className="flex gap-3">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Saving…</> : "Approve & Save Plan"}
            </Button>
            <Button variant="outline" onClick={() => setStatus("idle")}>Re-upload</Button>
          </div>
        </>
      )}
    </div>
  );
}
