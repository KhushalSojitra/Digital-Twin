import { createClient } from "npm:@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import * as XLSX from "npm:xlsx@0.18.5";
import { jsPDF } from "npm:jspdf@2.5.2";
import * as AutoTableMod from "npm:jspdf-autotable@3.8.4";
// deno-lint-ignore no-explicit-any
const AT = AutoTableMod as any;
const autoTable = (AT.autoTable ?? AT.default?.autoTable ?? AT.default?.default ?? AT.default) as (doc: unknown, opts: unknown) => void;
import { countConditions, matchesFilter, sortRows, type CellValue, type ColumnType, type ReportConfig, type SortLevel } from "./engine.ts";

// Called by pg_cron (dispatch_report_schedules) for a due Scheduled Report. No JWT: the schedule is claimed
// atomically (only due, active schedules), so a call can only ever send what the owner scheduled.

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const UUID = /^[0-9a-f-]{36}$/i;

// Same columns as Ticket Management (src/modules/tickets/TicketManageDialog.tsx).
const COLUMNS: Array<{ id: string; label: string; type: ColumnType }> = [
  { id: "title", label: "Title", type: "text" },
  { id: "description", label: "Description", type: "text" },
  { id: "type", label: "Ticket Type", type: "text" },
  { id: "status", label: "Status", type: "text" },
  { id: "priority", label: "Priority", type: "text" },
  { id: "nextAction", label: "Next Action", type: "text" },
  { id: "assignee", label: "Assignee", type: "text" },
  { id: "reporter", label: "Reporter", type: "text" },
  { id: "location", label: "Location / Camera", type: "text" },
  { id: "dueOn", label: "Due", type: "date" },
  { id: "slaBreached", label: "SLA Breached", type: "boolean" },
  { id: "subtask", label: "Sub-task", type: "boolean" },
  { id: "createdOn", label: "Created On", type: "date" },
  { id: "completedOn", label: "Completed On", type: "date" },
];
const DEFAULT_VISIBLE = ["title", "status", "priority", "nextAction", "assignee", "reporter", "location"];
const SCOPE_LABEL: Record<string, string> = { all: "All", inbox: "Inbox", assigned_me: "Assigned to Me", reported_me: "Reported by Me", unassigned: "Unassigned", related: "Related to Me", sla_breached: "SLA Breached" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Row = Record<string, CellValue>;
const typeOf = (col: string) => COLUMNS.find((c) => c.id === col)?.type ?? "text";
const valueOf = (r: Row, col: string) => (col === "priority" ? r.priority : r[col] ?? null);
const sortValueOf = (r: Row, col: string) => (col === "priority" ? r.priorityRank : r[col] ?? null);
function text(r: Row, col: string): string {
  const v = r[col];
  if (col === "assignee") return v ? String(v) : "Unassigned";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeOf(col) === "date" && v) {
    const s = String(v);
    const d = `${s.slice(8, 10)} ${MONTHS[Number(s.slice(5, 7)) - 1] ?? ""} ${s.slice(0, 4)}`;
    return s.length > 10 ? `${d} ${s.slice(11, 16)}` : d;
  }
  return v === null || v === undefined ? "" : String(v);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  let id: string | undefined;
  try {
    id = (await req.json())?.schedule_id;
  } catch { /* ignore */ }
  if (!id || !UUID.test(id)) return json({ error: "bad request" }, 400);

  const { data: s, error: claimErr } = await supabase.rpc("claim_report_schedule", { p_id: id });
  if (claimErr) return json({ error: "claim failed" }, 500);
  if (!s || !s.id) return json({ skipped: "not due" });

  const fail = async (reason: string) => {
    await supabase.from("ticket_report_schedules").update({ last_error: reason.slice(0, 300) }).eq("id", s.id);
    return json({ skipped: reason });
  };

  // view (the chosen one, else the owner's first view, else defaults)
  let view: { name: string; config: ReportConfig } | null = null;
  if (s.view_id) {
    const { data } = await supabase.from("ticket_report_views").select("name, config").eq("id", s.view_id).maybeSingle();
    view = data as typeof view;
  }
  if (!view) {
    const { data } = await supabase.from("ticket_report_views").select("name, config").eq("owner", s.owner).order("created_at").limit(1).maybeSingle();
    view = data as typeof view;
  }
  const cfg = view?.config;
  const visible = cfg?.columns?.filter((c) => c.visible && COLUMNS.some((x) => x.id === c.id)).map((c) => c.id) ?? DEFAULT_VISIBLE;
  if (!visible.includes("title")) visible.unshift("title");

  const { data: rowsData, error: rowsErr } = await supabase.rpc("report_rows", { p_owner: s.owner, p_scope: s.scope });
  if (rowsErr) return fail(`rows failed: ${rowsErr.message}`);
  let rows = (rowsData ?? []) as Row[];
  if (cfg?.filter && countConditions(cfg.filter)) rows = rows.filter((r) => matchesFilter(r, cfg.filter, valueOf, typeOf));
  const levels: SortLevel[] = [...(cfg?.group ?? []).filter((g) => !(cfg?.sort ?? []).some((x) => x.col === g)).map((col) => ({ col, dir: "asc" as const })), ...(cfg?.sort ?? [])];
  rows = sortRows(rows, levels, sortValueOf);

  const headers = visible.map((c) => COLUMNS.find((x) => x.id === c)!.label);
  const body = rows.map((r) => visible.map((c) => text(r, c)));
  const title = `${s.name} — ${view?.name ?? "Default View"} (${SCOPE_LABEL[s.scope] ?? "All"})`;
  const stamp = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
  const stem = `${String(s.name).replace(/[^\w-]+/g, "_").slice(0, 50) || "tickets"}_${new Date().toISOString().slice(0, 10)}`;

  let file: Uint8Array;
  let filename: string;
  let contentType: string;
  try {
    if (s.format === "json") {
      file = new TextEncoder().encode(JSON.stringify(body.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i]]))), null, 2));
      filename = `${stem}.json`;
      contentType = "application/json";
    } else if (s.format === "xlsx") {
      const sheet = XLSX.utils.aoa_to_sheet([headers, ...body]);
      sheet["!cols"] = headers.map((h, i) => ({ wch: Math.min(60, Math.max(h.length, ...body.slice(0, 200).map((r) => (r[i] ?? "").length)) + 2) }));
      const book = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(book, sheet, "Tickets");
      file = new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" }));
      filename = `${stem}.xlsx`;
      contentType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    } else {
      const doc = new jsPDF({ orientation: headers.length > 5 ? "landscape" : "portrait", unit: "pt" });
      doc.setFontSize(14);
      doc.text(title, 40, 40);
      doc.setFontSize(9);
      doc.text(`Generated ${stamp} IST · ${rows.length} tickets`, 40, 56);
      autoTable(doc, { head: [headers], body, startY: 68, styles: { fontSize: 8, cellPadding: 4, overflow: "linebreak" }, headStyles: { fillColor: [40, 46, 56] }, margin: { left: 40, right: 40 } });
      file = new Uint8Array(doc.output("arraybuffer"));
      filename = `${stem}.pdf`;
      contentType = "application/pdf";
    }
  } catch (e) {
    return fail(`file failed: ${String((e as Error)?.message ?? e)}`);
  }

  const smtpUser = Deno.env.get("SMTP_USER");
  const smtpPass = (Deno.env.get("SMTP_PASS") ?? "").replace(/\s/g, "");
  if (!smtpUser || !smtpPass) return fail("email not configured");
  const to = (s.recipients as string[]).filter((r) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r));
  if (to.length === 0) return fail("no recipients");
  const appUrl = (Deno.env.get("APP_URL") ?? "").replace(/\/$/, "");
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:560px;color:#0F172A">
    <h2 style="margin:0 0 8px;font-size:18px">${esc(s.name)}</h2>
    <p style="margin:0 0 12px;color:#475569">Scheduled ticket report · ${esc(view?.name ?? "Default View")} · ${esc(SCOPE_LABEL[s.scope] ?? "All")} · ${rows.length} tickets</p>
    <p style="margin:0 0 16px">The report is attached (${esc(filename)}), generated ${esc(stamp)} IST.</p>
    ${appUrl ? `<p style="margin:0 0 16px"><a href="${esc(appUrl)}/earth" style="display:inline-block;background:#2563EB;color:#fff;text-decoration:none;padding:9px 16px;border-radius:8px">Open Ticket Management</a></p>` : ""}
    <p style="margin:0;color:#94A3B8;font-size:12px">You receive this because you are a recipient of this scheduled report. OomniEye Digital Twin</p>
  </div>`;
  const client = new SMTPClient({
    connection: { hostname: Deno.env.get("SMTP_HOST") ?? "smtp.gmail.com", port: 465, tls: true, auth: { username: smtpUser, password: smtpPass } },
  });
  try {
    await client.send({
      from: `OomniEye Digital Twin <${smtpUser}>`,
      to,
      subject: `Ticket report: ${s.name}`,
      html,
      content: "auto",
      attachments: [{ filename, content: file, encoding: "binary", contentType }],
    });
  } catch (e) {
    return fail(`send failed: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
  } finally {
    try { await client.close(); } catch { /* ignore */ }
  }
  await supabase.from("ticket_report_schedules").update({ last_sent_at: new Date().toISOString(), last_error: null }).eq("id", s.id);
  return json({ sent: true, rows: rows.length });
});
