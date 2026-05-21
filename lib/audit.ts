import { supabase } from "./supabase";

interface AuditLogEntry {
  actor_type: "agent" | "user" | "system";
  actor_name: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  payroll_run_id?: string;
  employee_id?: string;
  field_name?: string;
  before_value?: string;
  after_value?: string;
  reason?: string;
  status?: string;
}

export async function writeAuditLog(entry: AuditLogEntry): Promise<void> {
  const { error } = await supabase.from("audit_logs").insert(entry);
  if (error) throw new Error(`Audit log failed: ${error.message}`);
}
