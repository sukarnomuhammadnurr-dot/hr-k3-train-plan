import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useUserRole() {
  return useQuery({
    queryKey: ["user-role"],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { role: null, trainerId: null };

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, trainer_id")
        .eq("id", session.user.id)
        .maybeSingle();

      // Fallback: kalau belum ada data di tabel profiles, anggap admin
      // (biar akun admin lu yang sekarang gak rusak)
      return {
        role: profile?.role ?? "admin",
        trainerId: profile?.trainer_id ?? null,
      };
    },
  });
}
