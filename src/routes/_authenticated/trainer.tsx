import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/AppLayout";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { allSessionsQuery, trainersQuery } from "@/lib/queries";
import { TRAINER_STATUSES, type Trainer } from "@/lib/types";
import { Avatar, fileToDataUrl } from "@/lib/appearance";

export const Route = createFileRoute("/_authenticated/trainer")({
  head: () => ({
    meta: [
      { title: "Trainer — TrainPlan" },
      { name: "description", content: "Kelola daftar trainer K3/HSE beserta status ketersediaannya." },
      { property: "og:title", content: "Trainer — TrainPlan" },
      { property: "og:description", content: "Kelola daftar trainer K3/HSE beserta status ketersediaannya." },
    ],
  }),
  component: TrainerPage,
});

function TrainerPage() {
  const qc = useQueryClient();
  const { data: trainers = [], isLoading } = useQuery(trainersQuery);
  const { data: sessions = [] } = useQuery(allSessionsQuery);
  const [editing, setEditing] = useState<Partial<Trainer> | null>(null);

  const save = useMutation({
    mutationFn: async (t: Partial<Trainer>) => {
      if (!t.name?.trim()) throw new Error("Nama trainer wajib diisi");
      if (t.id) {
        const { error } = await supabase.from("trainers").update({ name: t.name.trim(), status: t.status ?? "Aktif", photo_url: t.photo_url ?? null }).eq("id", t.id);
        if (error) throw error;
        await supabase.from("schedule_sessions").update({ trainer_name: t.name.trim() }).eq("trainer_id", t.id);
      } else {
        const { error } = await supabase.from("trainers").insert({ name: t.name.trim(), status: t.status ?? "Aktif", photo_url: t.photo_url ?? null });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trainers"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Data trainer tersimpan");
      setEditing(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("trainers").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trainers"] });
      toast.success("Trainer dihapus");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <PageHeader
        title="Trainer"
        description="Trainer dengan status selain Aktif tidak akan masuk ke generate jadwal."
        actions={
          <Button onClick={() => setEditing({ name: "", status: "Aktif" })} className="gap-2">
            <Plus className="h-4 w-4" /> Tambah Trainer
          </Button>
        }
      />
      <Card className="shadow-card overflow-hidden border-0">
        <Table>
          <TableHeader>
            <TableRow className="bg-primary-soft/60 hover:bg-primary-soft/60">
              <TableHead className="w-12">#</TableHead>
              <TableHead>Nama Trainer</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Total Sesi</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={5} className="py-8 text-center text-muted-foreground">Memuat…</TableCell></TableRow>}
            {trainers.map((t, i) => (
              <TableRow key={t.id}>
                <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar name={t.name} photo={t.photo_url} size={44} />
                    <span className="font-medium">{t.name}</span>
                  </div>
                </TableCell>
                <TableCell><StatusBadge status={t.status} /></TableCell>
                <TableCell className="text-right font-medium">{sessions.filter((s) => s.trainer_id === t.id).length}</TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setEditing(t)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label="Hapus"><Trash2 className="h-4 w-4" /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Hapus {t.name}?</AlertDialogTitle>
                          <AlertDialogDescription>Trainer akan dihapus dari daftar. Jadwal yang sudah dibuat tetap menyimpan nama pemateri.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Batal</AlertDialogCancel>
                          <AlertDialogAction onClick={() => remove.mutate(t.id)}>Hapus</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? "Edit Trainer" : "Tambah Trainer"}</DialogTitle></DialogHeader>
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (editing) save.mutate(editing); }}>
            <div className="space-y-1.5">
              <Label htmlFor="name">Nama</Label>
              <Input id="name" value={editing?.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Foto Trainer</Label>
              <div className="flex items-center gap-4">
                <Avatar name={editing?.name || "?"} photo={editing?.photo_url} size={64} />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" asChild>
                    <label className="cursor-pointer">
                      {editing?.photo_url ? "Ganti Foto" : "Upload Foto"}
                      <input type="file" accept=".jpg,.jpeg,.png" hidden onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = "";
                        if (!f) return;
                        if (!["image/jpeg", "image/png"].includes(f.type)) { toast.error("Format harus JPG atau PNG"); return; }
                        const url = await fileToDataUrl(f, 256);
                        setEditing((prev) => ({ ...prev, photo_url: url }));
                      }} />
                    </label>
                  </Button>
                  {editing?.photo_url && (
                    <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={() => setEditing({ ...editing, photo_url: null })}>Hapus Foto</Button>
                  )}
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={editing?.status ?? "Aktif"} onValueChange={(v) => setEditing({ ...editing, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TRAINER_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={save.isPending}>Simpan</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
