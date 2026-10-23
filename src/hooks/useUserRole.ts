import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type UserRole = "admin" | "trainer";

export function useUserRole() {
  return useQuery({
    queryKey: ["user-role"],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return { role: null, trainerId: null, email: null };

      const { data: profile } = await supabase
        .from("profiles")
        .select("role, trainer_id, email")
        .eq("id", session.user.id)
        .single();

      return {
        role: (profile?.role as UserRole) ?? null,
        trainerId: profile?.trainer_id ?? null,
        email: profile?.email ?? session.user.email ?? null,
      };
    },
  });
}

/** Helper: filter object buat query, otomatis nambah filter kalau trainer */
export function scopeToTrainer(trainerId: string | null | undefined, isTrainer: boolean) {
  return isTrainer && trainerId ? { trainer_id: trainerId } : {};
}
