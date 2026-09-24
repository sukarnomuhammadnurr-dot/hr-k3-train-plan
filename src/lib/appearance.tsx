import { useEffect } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { trainersQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const settingsQuery = queryOptions({
  queryKey: ["app_settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data ?? { id: 1, logo_url: null, cover_url: null, theme_color: null, updated_at: "" };
  },
  staleTime: 60_000,
});

export const useSettings = () => useQuery(settingsQuery).data;

/** Read an image file and return a (resized) data URL so it is stored permanently in the database. */
export async function fileToDataUrl(file: File, maxSize: number, keepTransparent = false): Promise<string> {
  const raw = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  if (file.type === "image/svg+xml") return raw;
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = raw;
  });
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return keepTransparent ? c.toDataURL("image/png") : c.toDataURL("image/jpeg", 0.85);
}

export function ThemeApplier() {
  const s = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    const c = s?.theme_color;
    const vars = ["--primary", "--ring", "--sidebar-primary", "--chart-1"];
    if (c) {
      vars.forEach((v) => root.style.setProperty(v, c));
      root.style.setProperty("--primary-soft", `color-mix(in oklab, ${c} 12%, white)`);
      root.style.setProperty("--primary-deep", `color-mix(in oklab, ${c} 70%, black)`);
    } else {
      [...vars, "--primary-soft", "--primary-deep"].forEach((v) => root.style.removeProperty(v));
    }
  }, [s?.theme_color]);
  return null;
}

export function Avatar({ name, photo, size = 40, className }: { name: string; photo?: string | null | undefined; size?: number; className?: string | undefined }) {
  const style = { width: size, height: size, fontSize: Math.max(10, size * 0.4) };
  if (photo)
    return <img src={photo} alt={name} style={style} className={cn("shrink-0 rounded-full object-cover", className)} />;
  return (
    <span style={style} className={cn("flex shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary", className)}>
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Avatar that looks up the trainer photo by id or name. */
export function TrainerAvatar({ id, name, size = 40, className }: { id?: string | null; name: string; size?: number; className?: string }) {
  const { data: trainers } = useQuery(trainersQuery);
  const t = trainers?.find((x) => (id && x.id === id) || x.name === name);
  return <Avatar name={name} photo={t?.photo_url} size={size} {...(className ? { className } : {})} />;
}
