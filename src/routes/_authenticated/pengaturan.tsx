import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ImageIcon, RotateCcw, Trash2, Upload } from "lucide-react";
import { PageHeader, AppLogo } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { fileToDataUrl, settingsQuery } from "@/lib/appearance";
import bannerAsset from "@/assets/training-banner.jpg.asset.json";

export const Route = createFileRoute("/_authenticated/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan Perusahaan — TrainPlan" },
      { name: "description", content: "Atur nama, alamat, logo, foto sampul, dan warna tema perusahaan." },
      { property: "og:title", content: "Pengaturan Perusahaan — TrainPlan" },
      { property: "og:description", content: "Atur nama, alamat, logo, foto sampul, dan warna tema perusahaan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

type Patch = {
  logo_url?: string | null;
  cover_url?: string | null;
  sidebar_bg_url?: string | null;
  theme_color?: string | null;
  name?: string;
  address?: string | null;
  info?: string | null;
};

function SettingsPage() {
  const qc = useQueryClient();
  const { data: s } = useQuery(settingsQuery);
  const logoRef = useRef<HTMLInputElement>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const sidebarRef = useRef<HTMLInputElement>(null);
  const [color, setColor] = useState("#1d4ed8");
  const [info, setInfo] = useState({ name: "", address: "", info: "" });
  useEffect(() => {
    if (s) setInfo({ name: s.name, address: s.address ?? "", info: s.info ?? "" });
  }, [s?.id, s?.name, s?.address, s?.info]);
  useEffect(() => {
    if (s?.theme_color?.startsWith("#")) setColor(s.theme_color);
  }, [s?.theme_color]);

  const save = useMutation({
    mutationFn: async (p: Patch) => {
      if (!s) throw new Error("Perusahaan tidak ditemukan");
      const { error } = await supabase
        .from("companies")
        .update(p as Record<string, unknown>)
        .eq("id", s.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["app_settings"] });
      toast.success("Tampilan diperbarui");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const onFile = async (f: File | undefined, kind: "logo" | "cover" | "sidebar") => {
    if (!f) return;
    const ok = kind === "logo" ? ["image/png", "image/jpeg", "image/svg+xml"] : ["image/png", "image/jpeg"];
    if (!ok.includes(f.type)) { toast.error("Format file tidak didukung"); return; }
    try {
      if (kind === "logo") {
        const url = await fileToDataUrl(f, 400, true);
        save.mutate({ logo_url: url });
      } else if (kind === "cover") {
        const url = await fileToDataUrl(f, 1800);
        save.mutate({ cover_url: url });
      } else {
        const url = await fileToDataUrl(f, 1200);
        save.mutate({ sidebar_bg_url: url });
      }
    } catch {
      toast.error("Gagal membaca gambar");
    }
  };

  const cover = s?.cover_url ?? bannerAsset.url;
  const sidebarBg = (s as { sidebar_bg_url?: string | null } | null | undefined)?.sidebar_bg_url;

  return (
    <div className="space-y-6">
      <PageHeader title="Pengaturan Perusahaan" description="Data perusahaan dipakai untuk tampilan aplikasi, header PDF, dan laporan." />

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>Data Perusahaan</CardTitle>
          <CardDescription>Company ID: <span className="font-mono font-semibold text-primary">{s?.code ?? "-"}</span> · Paket: {s?.plan ?? "-"}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><Label>Nama Perusahaan</Label><Input value={info.name} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Alamat</Label><Input value={info.address} onChange={(e) => setInfo({ ...info, address: e.target.value })} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Informasi Perusahaan</Label><Textarea rows={3} value={info.info} onChange={(e) => setInfo({ ...info, info: e.target.value })} /></div>
          <div className="sm:col-span-2"><Button disabled={!info.name.trim() || save.isPending} onClick={() => save.mutate({ name: info.name.trim(), address: info.address.trim() || null, info: info.info.trim() || null })}>Simpan Data Perusahaan</Button></div>
        </CardContent>
      </Card>

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>A. Logo Perusahaan</CardTitle>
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

      <Card className="shadow-card border-0">
        <CardHeader>
          <CardTitle>D. Background Sidebar</CardTitle>
          <CardDescription>Format JPG atau PNG (disarankan potret/vertikal). Gambar akan memudar halus dari biru gelap ke bawah.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-6">
          <div className="gradient-sidebar relative flex h-64 w-44 flex-col justify-between overflow-hidden rounded-2xl p-4 text-white shadow-md">
            {sidebarBg && (
              <>
                <img src={sidebarBg} alt="Preview Sidebar" className="absolute inset-0 h-full w-full object-cover object-bottom opacity-90" />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(7, 30, 74, 0.99) 0%, rgba(7, 30, 74, 0.92) 40%, rgba(7, 30, 74, 0.62) 70%, rgba(7, 30, 74, 0.28) 100%)",
                  }}
                />
              </>
            )}
            <div className="relative z-10 space-y-2 text-xs">
              <div className="font-bold">Menu Sidebar</div>
              <div className="rounded-lg bg-white/95 px-2.5 py-1.5 font-semibold text-primary">Dashboard</div>
              <div className="px-2.5 text-white/80">Program Training</div>
              <div className="px-2.5 text-white/80">Jadwal</div>
            </div>
            <div className="relative z-10 text-[10px] text-white/70">Pratinjau Sidebar</div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input ref={sidebarRef} type="file" accept=".png,.jpg,.jpeg" hidden onChange={(e) => { onFile(e.target.files?.[0], "sidebar"); e.target.value = ""; }} />
            <Button onClick={() => sidebarRef.current?.click()} className="gap-2"><ImageIcon className="h-4 w-4" /> {sidebarBg ? "Ganti Background" : "Upload Gambar Sidebar"}</Button>
            <Button variant="outline" disabled={!sidebarBg} onClick={() => save.mutate({ sidebar_bg_url: null })} className="gap-2"><RotateCcw className="h-4 w-4" /> Hapus (Polos Default)</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
