import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const trainersQuery = queryOptions({
  queryKey: ["trainers"],
  queryFn: async () => {
    const { data, error } = await supabase.from("trainers").select("*").order("created_at");
    if (error) throw error;
    return data;
  },
});

export const materialsQuery = queryOptions({
  queryKey: ["materials"],
  queryFn: async () => {
    const { data, error } = await supabase.from("materials").select("*").order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const schedulesQuery = queryOptions({
  queryKey: ["schedules"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("schedules")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const allSessionsQuery = queryOptions({
  queryKey: ["sessions", "all"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("schedule_sessions")
      .select("*")
      .order("session_date")
      .order("sort_order")
      .limit(5000);
    if (error) throw error;
    return data;
  },
});

export const scheduleSessionsQuery = (scheduleId: string) =>
  queryOptions({
    queryKey: ["sessions", scheduleId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schedule_sessions")
        .select("*")
        .eq("schedule_id", scheduleId)
        .order("sort_order");
      if (error) throw error;
      return data;
    },
  });

export const historyQuery = (scheduleId?: string) =>
  queryOptions({
    queryKey: ["history", scheduleId ?? "all"],
    queryFn: async () => {
      let q = supabase.from("session_history").select("*").order("created_at", { ascending: false }).limit(500);
      if (scheduleId) q = q.eq("schedule_id", scheduleId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

// Dates are plain "YYYY-MM-DD" strings; format them in UTC so the day never shifts with the device time zone.
export const formatDate = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

/** e.g. "Sabtu, 26 September 2026" */
export const formatLongDate = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
