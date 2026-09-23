import type { Database } from "@/integrations/supabase/types";

export type Trainer = Database["public"]["Tables"]["trainers"]["Row"];
export type Material = Database["public"]["Tables"]["materials"]["Row"];
export type Schedule = Database["public"]["Tables"]["schedules"]["Row"];
export type ScheduleSession = Database["public"]["Tables"]["schedule_sessions"]["Row"];
export type SessionHistory = Database["public"]["Tables"]["session_history"]["Row"];

export const TRAINER_STATUSES = ["Aktif", "Cuti", "Sakit", "Tidak tersedia"] as const;
export type TrainerStatus = (typeof TRAINER_STATUSES)[number];

export const TRAINER_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "oklch(0.6 0.15 30)",
  "oklch(0.55 0.12 190)",
  "oklch(0.5 0.15 290)",
];
