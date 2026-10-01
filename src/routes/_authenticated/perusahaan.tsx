import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, UserPlus } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fileToDataUrl, superAdminQuery, type Company } from "@/lib/appearance";
import { createCompanyAdmin, listCompanyAdmins } from "@/lib/companies.functions";

export const Route = createFileRoute("/_authenticated/perusahaan")({
  head: () => ({
    meta: [
      { title: "Super Admin Perusahaan — TrainPlan" },
      { name: "description", content: "Kelola daftar perusahaan pengguna TrainPlan: tambah, aktif/nonaktif, dan paket." },
      { property: "og:title", content: "Super Admin Perusahaan — TrainPlan" },
      { property: "og:description", content: "Kelola daftar perusahaan pengguna TrainPlan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CompaniesPage,
});

const PLANS = ["Basic", "Pro", "Enterprise"];

function CompaniesPage() {
  const qc = useQueryClient();
  const { data: isSuper, isLoading: l1 } = useQuery(superAdminQuery);
  const { data: rows = [] } = useQuery({
    queryKey: ["companies"],
    enabled: !!isSuper,
    queryFn: async () => {
      const { data, error } = await supabase.from("companies").select("*").order("created_at");
      if (error) throw error;
      return data as Company[];
    },
  });
  const fetchAdmins = useServerFn(listCompanyAdmins);
  const { data: admins = {} } = useQuery({ queryKey: ["company_admins"], enabled: !!isSuper, queryFn: () => fetchAdmins() });
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [edit, setEdit] = useState<Company | null>(null);
  const done = () => { qc.invalidateQueries({ queryKey: ["companies"] }); qc.invalidateQueries({ queryKey: ["app_settings"] }); };

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("companies").insert({ code: code.trim().toUpperCase(), name: name.trim() });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Perusahaan ditambahkan"); setCode(""); setName(""); done(); },
    onError: (e: Error) => toast.error(/duplicate/i.test(e.message) ? "Company ID sudah dipakai" : e.message),
  });
  const upd = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Company> }) => {
      const { error } = await supabase.from("companies").update(patch).eq("id", id);
      if (error) throw error;
    },
    onSuccess: done,
    onError: (e: Error) => toast.error(e.message),
  });

  if (l1) return null;
  if (!isSuper) return <p className="text-sm text-muted-foreground">Halaman ini khusus Super Admin TrainPlan.</p>;

  return (
    <div className="space-y-6">
      <PageHeader title="Super Admin TrainPlan" description="Kelola perusahaan, admin perusahaan, status aktif, dan paket penggunaan." />
      <Card className="shadow-card border-0">
        <CardHeader><CardTitle className="text-base">Tambah Perusahaan</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-[1fr_2fr_auto] sm:items-end">
          <div className="space-y-1"><Label>Company ID</Label><Input placeholder="ABC001" value={code} onChange={(e) => setCode(e.target.value)} /></div>
          <div className="space-y-1"><Label>Nama Perusahaan</Label><Input placeholder="PT ABC" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <Button className="gap-2" disabled={!code.trim() || !name.trim() || add.isPending} onClick={() => add.mutate()}><Plus className="h-4 w-4" /> Tambah</Button>
        </CardContent>
      </Card>
      <Card className="shadow-card border-0">
        <CardHeader><CardTitle className="text-base">Daftar Perusahaan ({rows.length})</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3">Company ID</th><th className="pr-3">Nama Perusahaan</th><th className="pr-3">Logo</th><th className="pr-3">Paket</th><th className="pr-3">Status</th><th className="pr-3">Admin Perusahaan</th><th className="pr-3">Tanggal dibuat</th><th></th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b">
                  <td className="py-2 pr-3 font-mono font-semibold text-primary">{c.code}</td>
                  <td className="pr-3">{c.name}</td>
                  <td className="pr-3">{c.logo_url ? <img src={c.logo_url} alt="" className="h-8 w-8 object-contain" /> : <span className="text-xs text-muted-foreground">—</span>}</td>
                  <td className="pr-3">{c.plan}</td>
                  <td className="pr-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={c.is_active} onCheckedChange={(v) => upd.mutate({ id: c.id, patch: { is_active: v } })} />
                      <Badge variant={c.is_active ? "default" : "secondary"}>{c.is_active ? "Aktif" : "Nonaktif"}</Badge>
                    </div>
                  </td>
                  <td className="pr-3 text-xs">{(admins[c.id] ?? []).join(", ") || <span className="text-muted-foreground">Belum ada</span>}</td>
                  <td className="pr-3 text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("id-ID")}</td>
                  <td><Button size="sm" variant="outline" className="gap-1.5" onClick={() => setEdit(c)}><Pencil className="h-3.5 w-3.5" /> Edit Perusahaan</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">Perusahaan nonaktif tidak bisa mengakses datanya, tetapi semua data tetap tersimpan.</p>
        </CardContent>
      </Card>
      {edit && <EditCompanyDialog company={edit} admins={admins[edit.id] ?? []} onClose={() => setEdit(null)} onSaved={done} />}
    </div>
  );
}

function EditCompanyDialog({ company, admins, onClose, onSaved }: { company: Company; admins: string[]; onClose: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(company.name);
  const [code, setCode] = useState(company.code);
  const [plan, setPlan] = useState(company.plan);
  const [active, setActive] = useState(company.is_active);
  const [logo, setLogo] = useState<string | null>(company.logo_url);
  const [confirmCode, setConfirmCode] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const createAdmin = useServerFn(createCompanyAdmin);
  const codeChanged = code.trim().toUpperCase() !== company.code;

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("companies").update({
        name: name.trim(), code: code.trim().toUpperCase(), plan, is_active: active, logo_url: logo,
      }).eq("id", company.id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Perusahaan disimpan"); onSaved(); onClose(); },
    onError: (e: Error) => toast.error(/duplicate/i.test(e.message) ? "Company ID sudah dipakai" : e.message),
  });
  const addAdmin = useMutation({
    mutationFn: () => createAdmin({ data: { companyId: company.id, email: email.trim(), password } }),
    onSuccess: () => { toast.success("Akun admin perusahaan dibuat"); setEmail(""); setPassword(""); qc.invalidateQueries({ queryKey: ["company_admins"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Edit Perusahaan</DialogTitle><DialogDescription>{company.name} · {company.code}</DialogDescription></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1"><Label>Nama Perusahaan</Label><Input value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="space-y-1">
            <Label>Logo Perusahaan</Label>
            <div className="flex items-center gap-3">
              {logo ? <img src={logo} alt="" className="h-12 w-12 rounded border object-contain" /> : <div className="h-12 w-12 rounded border bg-muted" />}
              <Input type="file" accept="image/png,image/jpeg,image/svg+xml" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setLogo(await fileToDataUrl(f, 400, true)); }} />
              {logo && <Button variant="ghost" size="sm" onClick={() => setLogo(null)}>Hapus</Button>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1"><Label>Company ID</Label><Input value={code} onChange={(e) => setCode(e.target.value)} /></div>
            <div className="space-y-1"><Label>Paket</Label>
              <Select value={plan} onValueChange={setPlan}><SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{PLANS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent></Select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={active} onCheckedChange={setActive} /> {active ? "Aktif" : "Nonaktif"}</label>
          <Button className="w-full" disabled={!name.trim() || !code.trim() || save.isPending} onClick={() => (codeChanged ? setConfirmCode(true) : save.mutate())}>Simpan Perubahan</Button>

          <div className="space-y-2 border-t pt-4">
            <Label>Admin Perusahaan</Label>
            <p className="text-xs text-muted-foreground">{admins.length ? admins.join(", ") : "Belum ada admin."}</p>
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <Input type="email" placeholder="admin@perusahaan.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input type="password" placeholder="Password (min. 8)" value={password} onChange={(e) => setPassword(e.target.value)} />
              <Button className="gap-1.5" disabled={!email.trim() || password.length < 8 || addAdmin.isPending} onClick={() => addAdmin.mutate()}><UserPlus className="h-4 w-4" /> Buat Akun</Button>
            </div>
          </div>
        </div>
        <AlertDialog open={confirmCode} onOpenChange={setConfirmCode}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Ubah Company ID?</AlertDialogTitle>
              <AlertDialogDescription>
                Company ID berubah dari <b>{company.code}</b> menjadi <b>{code.trim().toUpperCase()}</b>. Semua data perusahaan tetap aman, tetapi link/QR evaluasi lama yang memakai {company.code} tidak berlaku lagi — unduh QR baru setelah menyimpan.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={() => save.mutate()}>Ya, ubah Company ID</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
