import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ImageIcon, RotateCcw, Trash2, Upload } from "lucide-react";
import { PageHeader, AppLogo } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { fileToDataUrl, settingsQuery } from "@/lib/appearance";
import bannerAsset from "@/assets/training-banner.jpg.asset.json";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan Tampilan — TrainPlan" },
      { name: "description", content: "Atur logo, foto sampul dashboard, dan warna tema TrainPlan." },
      { property: "og:title", content: "Pengaturan Tampilan — TrainPlan" },
      { property: "og:description", content: "Atur logo, foto sampul dashboard, dan warna tema TrainPlan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

type Patch = { logo_url?: string | null; cover_url?: string | null; theme_color?: string | null };

function SettingsPage() {
  const qc = useQueryClient();
  const { data: s } = useQuery(settingsQuery);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const [color, setColor] = useState("#1d4ed8");
  useEffect(() => {
    if (s?.theme_color?.startsWith("#")) setColor(s.theme_color);
  }, [s?.theme_color]);

  const save = useMutation({
    mutationFn: async (p: Patch) => {
      const { error } = await supabase.from("app_settings").upsert({ id: 1, ...p, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["app_settings"] });
      toast.success("Tampilan diperbarui");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onFile = async (f: File | undefined, kind: "logo" | "cover") => {
    if (!f) return;
    const ok = kind === "logo" ? ["image/png", "image/jpeg", "image/svg+xml"] : ["image/png", "image/jpeg"];
    if (!ok.includes(f.type)) { toast.error("Format file tidak didukung"); return; }
    try {
      const url = kind === "logo" ? await fileToDataUrl(f, 400, true) : await fileToDataUrl(f, 1800);
      save.mutate(kind === "logo" ? { logo_url: url } : { cover_url: url });
    } catch {
      toast.error("Gagal membaca gambar");
    }
  };

  const cover = s?.cover_url ?? bannerAsset.url;

  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan Tampilan" description="Perubahan langsung diterapkan ke seluruh aplikasi dan tersimpan permanen." />

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>A. Logo Aplikasi</CardTitle>
          <CardDescription>Format PNG, JPG, atau SVG. Logo transparan didukung.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-6">
          <div className="gradient-sidebar flex h-24 w-24 items-center justify-center rounded-xl p-3">
            <AppLogo className="h-16 w-16" />
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={logoRef} type="file" accept=".png,.jpg,.jpeg,.svg" hidden onChange={(e) => { onFile(e.target.files?.[0], "logo"); e.target.value = ""; }} />
            <Button onClick={() => logoRef.current?.click()} className="gap-2"><Upload className="h-4 w-4" /> {s?.logo_url ? "Ganti Logo" : "Upload Logo"}</Button>
            <Button variant="outline" disabled={!s?.logo_url} onClick={() => save.mutate({ logo_url: null })} className="gap-2"><Trash2 className="h-4 w-4" /> Hapus (pakai logo default)</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>B. Foto Sampul Dashboard</CardTitle>
          <CardDescription>Format JPG atau PNG. Pratinjau banner di bawah ini.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div
            className="flex h-40 flex-col justify-center rounded-2xl bg-cover bg-center px-6 text-primary-foreground"
            style={{
              backgroundImage: `linear-gradient(105deg, color-mix(in oklab, var(--primary) 96%, transparent) 0%, color-mix(in oklab, var(--primary) 82%, transparent) 45%, color-mix(in oklab, var(--primary) 55%, transparent) 100%), url("${cover}")`,
            }}
          >
            <div className="text-xl font-bold" style={{ textShadow: "0 2px 8px rgb(0 0 0 / 0.3)" }}>Manajemen Jadwal Training</div>
            <div className="text-sm opacity-90">Pratinjau tampilan banner</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={coverRef} type="file" accept=".png,.jpg,.jpeg" hidden onChange={(e) => { onFile(e.target.files?.[0], "cover"); e.target.value = ""; }} />
            <Button onClick={() => coverRef.current?.click()} className="gap-2"><ImageIcon className="h-4 w-4" /> Upload Gambar Baru</Button>
            <Button variant="outline" disabled={!s?.cover_url} onClick={() => save.mutate({ cover_url: null })} className="gap-2"><RotateCcw className="h-4 w-4" /> Hapus / Kembalikan Default</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>C. Warna Tema</CardTitle>
          <CardDescription>Pilih warna utama aplikasi.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button variant={!s?.theme_color ? "default" : "outline"} onClick={() => save.mutate({ theme_color: null })}>Biru Default TrainPlan</Button>
          <div className="flex items-center gap-2">
            <Input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer p-1" />
            <Button variant={s?.theme_color ? "default" : "outline"} onClick={() => save.mutate({ theme_color: color })}>Terapkan Custom Color</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
