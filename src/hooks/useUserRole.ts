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

      return {
        role: profile?.role ?? "admin", // Fallback ke admin
        trainerId: profile?.trainer_id ?? null,
      };
    },
  });
}
