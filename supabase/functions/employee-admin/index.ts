import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, "Content-Type": "application/json" },
    });

  try {
    if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Faça login como administrador." }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false },
    });
    const { data: callerData, error: callerError } = await callerClient.auth.getUser();
    if (callerError || callerData.user?.email?.toLowerCase() !== "janioteixeira2014@gmail.com") {
      return json({ error: "Somente o administrador autorizado pode cadastrar funcionários." }, 403);
    }

    const body = await req.json();
    if (body.action !== "create") return json({ error: "Ação inválida." }, 400);
    const nome = String(body.nome || "").trim();
    const usuario = String(body.usuario || "").trim().toLowerCase();
    const senha = String(body.senha || "");
    const perfil = String(body.perfil || "Funcionário");
    if (!nome || !/^[a-z0-9._-]{3,30}$/.test(usuario) || senha.length < 8 ||
        !["Funcionário", "Gerente"].includes(perfil)) {
      return json({ error: "Confira nome, usuário (3 a 30 caracteres), perfil e senha (mínimo 8 caracteres)." }, 400);
    }

    const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
    const email = `${usuario}@usuarios.mjvariedades.com`;
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome, usuario, perfil, app: "mj-variedades" },
    });
    if (error) return json({ error: error.message }, 400);
    return json({ id: data.user.id, usuario, perfil });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Erro interno." }, 500);
  }
});
