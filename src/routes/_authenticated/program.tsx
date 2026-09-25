import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Sun, Sunset, Link2, Info, Plus, Pencil, Trash2, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { materialsQuery } from "@/lib/queries";
import type { Material } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/program")({
  head: () => ({
    meta: [
      { title: "Program Training — TrainPlan" },
      { name: "description", content: "Kelola materi training harian K3/HSE: materi pagi dan siang, jam, kelas, dan materi lanjutan." },
      { property: "og:title", content: "Program Training — TrainPlan" },
      { property: "og:description", content: "Kelola materi training harian K3/HSE: materi pagi dan siang, jam, kelas, dan materi lanjutan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ProgramPage,
});

type Form = {
  id?: string;
  name: string;
  period: "pagi" | "siang";
  start_time: string;
  end_time: string;
  scope: "all" | "A" | "B";
  is_active: boolean;
  next: string;
};
const empty: Form = { name: "", period: "pagi", start_time: "08:00", end_time: "09:00", scope: "all", is_active: true, next: "none" };
const toInput = (t: string) => t.replace(".", ":").padStart(5, "0");
const toStore = (t: string) => t.replace(":", ".");
const newKey = () => "m_" + Math.random().toString(36).slice(2, 10);

function ProgramPage() {
  const qc = useQueryClient();
  const { data: materials = [] } = useQuery(materialsQuery);
  const [form, setForm] = useState<Form | null>(null);
  const [del, setDel] = useState<Material | null>(null);
  const [saving, setSaving] = useState(false);
  const byId = new Map(materials.map((m) => [m.id, m]));
  const sortT = (a: Material, b: Material) => a.start_time.localeCompare(b.start_time) || a.sort_order - b.sort_order;
  const pagi = materials.filter((m) => m.period === "pagi").sort(sortT);
  const siang = materials.filter((m) => m.period === "siang").sort(sortT);

  const openEdit = (m: Material) =>
    setForm({
      id: m.id, name: m.name, period: m.period as "pagi" | "siang",
      start_time: toInput(m.start_time), end_time: toInput(m.end_time),
      scope: (m.class_scope as "A" | "B") ?? "all", is_active: m.is_active, next: m.next_material_id ?? "none",
    });

  const save = async () => {
    if (!form || !form.name.trim()) { toast.error("Nama materi wajib diisi"); return; }
    if (form.start_time >= form.end_time) { toast.error("Jam selesai harus setelah jam mulai"); return; }
    setSaving(true);
    try {
      const existing = form.id ? byId.get(form.id) : undefined;
      const role_key = existing?.role_key ?? newKey();
      const payload = {
        name: form.name.trim(), period: form.period,
        start_time: toStore(form.start_time), end_time: toStore(form.end_time),
        class_scope: form.scope === "all" ? null : form.scope,
        is_active: form.is_active,
        next_material_id: form.next === "none" ? null : form.next,
      };
      let id = form.id;
      if (id) {
        const { error } = await supabase.from("materials").update(payload).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("materials")
          .insert({ ...payload, role_key, sort_order: materials.length + 1 }).select("id").single();
        if (error) throw error;
        id = data.id;
      }
      // Old follow-up that is no longer linked gets its own key
      const oldNext = existing?.next_material_id;
      if (oldNext && oldNext !== payload.next_material_id) {
        await supabase.from("materials").update({ role_key: newKey() }).eq("id", oldNext);
      }
      // Follow-up shares the main material's key → same trainer
      if (payload.next_material_id) {
        await supabase.from("materials").update({
          role_key, period: payload.period, class_scope: payload.class_scope,
        }).eq("id", payload.next_material_id);
      }
      toast.success("Materi disimpan");
      setForm(null);
      qc.invalidateQueries({ queryKey: ["materials"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!del) return;
    const { error } = await supabase.from("materials").delete().eq("id", del.id);
    if (error) toast.error(error.message);
    else toast.success("Materi dihapus");
    setDel(null);
    qc.invalidateQueries({ queryKey: ["materials"] });
  };

  const List = ({ items }: { items: Material[] }) => (
    <ol className="relative space-y-3 border-l-2 border-primary/20 pl-6">
      {items.length === 0 && <p className="text-sm text-muted-foreground">Belum ada materi.</p>}
      {items.map((m) => {
        const next = m.next_material_id ? byId.get(m.next_material_id) : undefined;
        const isFollow = materials.some((x) => x.next_material_id === m.id);
        return (
          <li key={m.id} className={`relative ${m.is_active ? "" : "opacity-50"}`}>
            <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-card bg-primary" />
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                    {m.start_time} – {m.end_time}
                  </span>
                  <Badge variant="outline">{m.class_scope ? `Kelas ${m.class_scope}` : "Semua Kelas"}</Badge>
                  {!m.is_active && <Badge variant="secondary">Tidak Aktif</Badge>}
                  {isFollow && (
                    <Badge className="gap-1 bg-warning text-warning-foreground hover:bg-warning"><Link2 className="h-3 w-3" /> Materi lanjutan</Badge>
                  )}
                </div>
                <div className="mt-1 font-medium">{m.name}</div>
                {next && (
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                    <ArrowRight className="h-3 w-3" /> lanjut {next.name} (trainer sama)
                  </div>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="icon" variant="ghost" aria-label="Edit Materi" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="ghost" aria-label="Hapus Materi" onClick={() => setDel(m)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div>
      <PageHeader
        title="Program Training"
        description="Struktur materi training harian yang digunakan sebagai dasar generate jadwal."
        actions={<Button onClick={() => setForm({ ...empty })} className="gap-2"><Plus className="h-4 w-4" /> Tambah Materi</Button>}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="flex items-center gap-2"><Sun className="h-5 w-5 text-warning" /> Materi Pagi</CardTitle></CardHeader>
          <CardContent><List items={pagi} /></CardContent>
        </Card>
        <Card className="shadow-card border-0">
          <CardHeader><CardTitle className="flex items-center gap-2"><Sunset className="h-5 w-5 text-primary" /> Materi Siang</CardTitle></CardHeader>
          <CardContent><List items={siang} /></CardContent>
        </Card>
      </div>

      <Card className="shadow-card mt-4 border-0 bg-primary-soft/60">
        <CardContent className="flex gap-3 p-5 text-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-semibold text-primary-deep">Aturan Program</p>
            <ul className="list-disc space-y-1 pl-4 text-foreground/80">
              <li>Materi dengan <b>materi lanjutan</b> selalu dipegang trainer yang sama (mis. Ketinggian &amp; Pengelasan → Environmental).</li>
              <li>Materi <b>Tidak Aktif</b> tidak dipakai saat generate jadwal.</li>
              <li>Mode 2 kelas: materi "Semua Kelas" diberikan ke Kelas A dan B; materi Kelas A/B hanya ke kelas tersebut.</li>
              <li>Trainer sesi siang selalu mendapat jadwal materi pagi di hari yang sama dan tetap di kelas yang sama.</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{form?.id ? "Edit Materi" : "Tambah Materi"}</DialogTitle></DialogHeader>
          {form && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Nama Materi</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Working at Height" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Kategori</Label>
                  <Select value={form.period} onValueChange={(v) => setForm({ ...form, period: v as Form["period"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="pagi">Materi Pagi</SelectItem><SelectItem value="siang">Materi Siang</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Kelas</Label>
                  <Select value={form.scope} onValueChange={(v) => setForm({ ...form, scope: v as Form["scope"] })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Semua Kelas</SelectItem><SelectItem value="A">Kelas A</SelectItem><SelectItem value="B">Kelas B</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Jam Mulai</Label>
                  <Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Jam Selesai</Label>
                  <Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <Select value={form.is_active ? "1" : "0"} onValueChange={(v) => setForm({ ...form, is_active: v === "1" })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="1">Aktif</SelectItem><SelectItem value="0">Tidak Aktif</SelectItem></SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Materi lanjutan</Label>
                  <Select value={form.next} onValueChange={(v) => setForm({ ...form, next: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Tidak ada</SelectItem>
                      {materials.filter((m) => m.id !== form.id).map((m) => (
                        <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Materi lanjutan akan dipegang trainer yang sama setelah materi ini selesai.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Batal</Button>
            <Button onClick={save} disabled={saving}>Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus materi?</AlertDialogTitle>
            <AlertDialogDescription>"{del?.name}" akan dihapus dari program. Jadwal yang sudah dibuat tidak berubah.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={remove}>Hapus</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
