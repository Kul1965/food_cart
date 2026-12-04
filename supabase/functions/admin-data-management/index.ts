// Babita Food Cart — admin-only data management API
// Deploy with Supabase Edge Functions. Required secrets:
// SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const TABLES = ["cart_customers", "cart_orders", "cart_recipes", "cart_messages"] as const;
type TableName = typeof TABLES[number];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !service) return reply({ error: "Edge Function secrets are incomplete" }, 500);

  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return reply({ error: "Admin sign-in required" }, 401);
  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return reply({ error: "Session expired. Sign in again." }, 401);
  if (userData.user.app_metadata?.role !== "admin") return reply({ error: "Admin role is required" }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "Invalid JSON" }, 400); }
  const db = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
  const action = String(body.action || "");

  if (action === "list") {
    const results = await Promise.all([
      ...TABLES.map((table) => db.from(table).select("*").order("created_at", { ascending: false }).limit(500).then((r) => ({ table, ...r }))),
      db.from("cart_data_archive").select("*").order("archived_at", { ascending: false }).limit(500).then((r) => ({ table: "cart_data_archive", ...r })),
    ]);
    const errors = results.filter((r) => r.error).map((r) => ({ table: r.table, message: r.error!.message }));
    const data: Record<string, unknown[]> = {};
    for (const r of results) if (!r.error) data[r.table] = r.data || [];
    return reply({ data, errors });
  }

  if (action === "archive") {
    const table = String(body.table || "") as TableName;
    const id = String(body.id || "");
    if (!TABLES.includes(table) || !id) return reply({ error: "Invalid table or record ID" }, 400);
    const found = await db.from(table).select("*").eq("id", id).maybeSingle();
    if (found.error) return reply({ error: found.error.message }, 400);
    if (!found.data) return reply({ error: "Record not found" }, 404);
    const saved = await db.from("cart_data_archive").insert({
      source_table: table, source_id: id, record_data: found.data, archived_by: userData.user.id,
    }).select("id").single();
    if (saved.error) return reply({ error: saved.error.message }, 400);
    const removed = await db.from(table).delete().eq("id", id);
    if (removed.error) {
      await db.from("cart_data_archive").delete().eq("id", saved.data.id);
      return reply({ error: "Archive copy was rolled back because source could not be removed: " + removed.error.message }, 400);
    }
    return reply({ ok: true });
  }

  if (action === "restore") {
    const id = String(body.id || "");
    if (!id) return reply({ error: "Archive ID required" }, 400);
    const archived = await db.from("cart_data_archive").select("*").eq("id", id).maybeSingle();
    if (archived.error) return reply({ error: archived.error.message }, 400);
    if (!archived.data || !TABLES.includes(archived.data.source_table)) return reply({ error: "Archive record not found or invalid" }, 404);
    const restored = await db.from(archived.data.source_table).insert(archived.data.record_data);
    if (restored.error) return reply({ error: "Restore failed: " + restored.error.message }, 400);
    const removed = await db.from("cart_data_archive").delete().eq("id", id);
    if (removed.error) return reply({ error: "Record restored, but archive copy remains: " + removed.error.message }, 400);
    return reply({ ok: true });
  }

  if (action === "delete_archive") {
    const id = String(body.id || "");
    if (!id) return reply({ error: "Archive ID required" }, 400);
    const removed = await db.from("cart_data_archive").delete().eq("id", id);
    if (removed.error) return reply({ error: removed.error.message }, 400);
    return reply({ ok: true });
  }

  return reply({ error: "Unknown action" }, 400);
});
