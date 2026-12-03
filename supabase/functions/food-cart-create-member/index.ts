// Supabase Edge Function: food-cart-create-member
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, DELETE, OPTIONS"
};

function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  let phone = "";
  if (digits.length === 10) phone = "+91" + digits;
  else if (digits.length === 12 && digits.startsWith("91")) phone = "+" + digits;
  else if (digits.length >= 8 && digits.length <= 15) phone = "+" + digits;
  if (!/^\+[0-9]{8,15}$/.test(phone)) throw new Error("Valid contact number required");
  return phone;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const auth = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } }
  });
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: "Unauthorized" }, 401);

  const { data: caller, error: callerError } = await supabase
    .from("food_cart_profiles").select("role, active").eq("user_id", user.id).maybeSingle();
  if (callerError || !caller || !caller.active || !["admin", "owner"].includes(caller.role)) {
    return json({ error: "Admin role required" }, 403);
  }

  if (req.method === "POST") {
    let body;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }

    const displayName = String(body.displayName ?? "").trim();
    const phone = normalizePhone(body.phone);
    const password = String(body.password ?? "");
    const imageUrl = String(body.imageUrl ?? "").slice(0, 70000);

    if (!displayName) return json({ error: "Member name required" }, 400);
    if (password.length < 8) return json({ error: "Password must be at least 8 characters" }, 400);

    const { data, error } = await admin.auth.admin.createUser({
      phone,
      phone_confirm: true,
      password,
      user_metadata: { display_name: displayName, phone, image_url: imageUrl }
    });
    if (error) return json({ error: error.message }, 400);

    const { error: profileError } = await admin.from("food_cart_profiles").insert({
      user_id: data.user.id,
      display_name: displayName,
      phone,
      image_url: imageUrl,
      role: "customer",
      active: true
    });

    if (profileError) {
      await admin.auth.admin.deleteUser(data.user.id);
      return json({ error: profileError.message }, 400);
    }

    return json({ id: data.user.id, displayName, phone, role: "customer" }, 200);
  }

  if (req.method === "DELETE") {
    const body = await req.json();
    const userId = String(body.userId ?? "");
    if (!userId) return json({ error: "userId required" }, 400);

    const { data: target } = await admin.from("food_cart_profiles").select("role").eq("user_id", userId).maybeSingle();
    if (target?.role === "owner") return json({ error: "Owner accounts cannot be deleted here" }, 403);

    await admin.from("food_cart_profiles").update({ active: false }).eq("user_id", userId);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return json({ error: error.message }, 400);
    return json({ deleted: true }, 200);
  }

  return json({ error: "Method not allowed" }, 405);

  function json(body, status) {
    return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
