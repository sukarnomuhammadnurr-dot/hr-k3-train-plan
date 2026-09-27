import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { superAdminQuery, type Company } from "@/lib/appearance";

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
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const done = () => qc.invalidateQueries({ queryKey: ["companies"] });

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
      <PageHeader title="Super Admin TrainPlan" description="Kelola perusahaan, status aktif, dan paket penggunaan." />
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
          <table className="w-full min-w-[640px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground">
              <th className="py-2 pr-3">Company ID</th><th className="pr-3">Nama</th><th className="pr-3">Paket</th><th className="pr-3">Status</th><th>Dibuat</th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-b">
                  <td className="py-2 pr-3 font-mono font-semibold text-primary">{c.code}</td>
                  <td className="pr-3">{c.name}</td>
                  <td className="pr-3">
                    <Select value={c.plan} onValueChange={(v) => upd.mutate({ id: c.id, patch: { plan: v } })}>
                      <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>{PLANS.map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}</SelectContent>
                    </Select>
                  </td>
                  <td className="pr-3">
                    <div className="flex items-center gap-2">
                      <Switch checked={c.is_active} onCheckedChange={(v) => upd.mutate({ id: c.id, patch: { is_active: v } })} />
                      <Badge variant={c.is_active ? "default" : "secondary"}>{c.is_active ? "Aktif" : "Nonaktif"}</Badge>
                    </div>
                  </td>
                  <td className="text-xs text-muted-foreground">{new Date(c.created_at).toLocaleDateString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-muted-foreground">Perusahaan juga bisa mendaftar sendiri dari halaman Daftar; Company ID dibuat otomatis. Perusahaan nonaktif tidak bisa mengakses datanya.</p>
        </CardContent>
      </Card>
    </div>
  );
}
