// Supabase Edge Function: food-cart-create-member
// Deploy with Supabase CLI. Set SUPABASE_SERVICE_ROLE_KEY automatically by Supabase.
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS"
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: auth } } }
  );
  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });

  const { data: caller } = await supabase
    .from("food_cart_profiles")
    .select("role, active")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!caller || !caller.active || !["admin", "owner"].includes(caller.role)) {
    return new Response(JSON.stringify({ error: "Admin role required" }), { status: 403, headers: corsHeaders });
  }

  if (req.method === "POST") {
    const body = await req.json();
    const displayName = String(body.displayName ?? "").trim();
    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const role = body.role === "staff" ? "staff" : "customer";
    if (!displayName || !email || password.length < 8) {
      return new Response(JSON.stringify({ error: "Name, email, and an 8+ character password are required" }), { status: 400, headers: corsHeaders });
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName }
    });
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: corsHeaders });

    const { error: profileError } = await admin
      .from("food_cart_profiles")
      .insert({ user_id: data.user.id, display_name: displayName, role, active: true });
    if (profileError) await admin.auth.admin.deleteUser(data.user.id);
    if (profileError) return new Response(JSON.stringify({ error: profileError.message }), { status: 400, headers: corsHeaders });

    return new Response(JSON.stringify({ id: data.user.id, email, displayName, role }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  if (req.method === "DELETE") {
    const body = await req.json();
    const userId = String(body.userId ?? "");
    if (!userId) return new Response(JSON.stringify({ error: "userId required" }), { status: 400, headers: corsHeaders });

    const { data: target } = await admin
      .from("food_cart_profiles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();
    if (target?.role === "owner") return new Response(JSON.stringify({ error: "Owner accounts cannot be deleted here" }), { status: 403, headers: corsHeaders });

    await admin.from("food_cart_profiles").update({ active: false }).eq("user_id", userId);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: corsHeaders });
    return new Response(JSON.stringify({ deleted: true }), { status: 200, headers: corsHeaders });
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: corsHeaders });
});
