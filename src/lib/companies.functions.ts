import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertSuper(supabase: { rpc: (fn: "is_super_admin") => PromiseLike<{ data: unknown }> }) {
  const { data } = await supabase.rpc("is_super_admin");
  if (!data) throw new Error("Hanya Super Admin yang dapat melakukan ini");
}

/** Emails of company admins per company (Super Admin only). */
export const listCompanyAdmins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertSuper(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: members, error } = await supabaseAdmin.from("company_members").select("user_id, company_id");
    if (error) throw error;
    const { data: users } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
    const emailOf = new Map(users.users.map((u) => [u.id, u.email ?? ""]));
    const out: Record<string, string[]> = {};
    for (const m of members ?? []) (out[m.company_id] ??= []).push(emailOf.get(m.user_id) ?? "");
    return out;
  });

export const createCompanyAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ companyId: z.string().uuid(), email: z.string().email().max(255), password: z.string().min(8).max(72) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertSuper(context.supabase);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      app_metadata: { company_id: data.companyId },
    });
    if (error) throw new Error(/already/i.test(error.message) ? "Email sudah terdaftar" : error.message);
    return { ok: true };
  });
