import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarDays, Trash2, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/AppLayout";
import { GenerateScheduleDialog } from "@/components/GenerateScheduleDialog";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { schedulesQuery, formatDate } from "@/lib/queries";
import { addDays } from "@/lib/scheduler";
import { useUserRole } from "@/hooks/useUserRole";

export const Route = createFileRoute("/_authenticated/jadwal/")({
  head: () => ({
    meta: [
      { title: "Jadwal — TrainPlan" },
      { name: "description", content: "Daftar jadwal training dan generator jadwal otomatis dengan rotasi trainer." },
    ],
  }),
  component: JadwalList,
});

function JadwalList() {
  const qc = useQueryClient();
  const { data: user } = useUserRole();
  const isTrainer = user?.role === "trainer";

  const { data: schedules = [], isLoading } = useQuery(schedulesQuery);
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("schedules").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["schedules"] });
      qc.invalidateQueries({ queryKey: ["sessions"] });
      toast.success("Jadwal dihapus");
    },
  });

  return (
    <div>
      <PageHeader 
        title="Jadwal" 
        description={isTrainer ? "Daftar jadwal training yang sedang berjalan." : "Buat jadwal otomatis dan kelola jadwal yang sudah ada."} 
        actions={!isTrainer ? <GenerateScheduleDialog /> : undefined} 
      />
      {isLoading && <p className="text-sm text-muted-foreground">Memuat…</p>}
      {!isLoading && schedules.length === 0 && (
        <Card className="shadow-card border-0 border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary"><CalendarDays className="h-7 w-7" /></div>
            <p className="font-semibold">Belum ada jadwal</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              {isTrainer ? "Belum ada jadwal training yang dibuat oleh Admin." : 'Klik "Buat Jadwal Otomatis" untuk menyusun jadwal dengan rotasi trainer round robin.'}
            </p>
          </CardContent>
        </Card>
      )}
      <div className="grid gap-3">
        {schedules.map((s) => (
          <Card key={s.id} className="shadow-card border-0 transition-shadow hover:shadow-lg">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <span className="text-lg font-bold leading-none">{new Date(s.start_date + "T00:00:00").getDate()}</span>
                <span className="text-[10px] uppercase">{new Date(s.start_date + "T00:00:00").toLocaleDateString("id-ID", { month: "short" })}</span>
              </div>
              <Link to="/jadwal/$id" params={{ id: s.id }} className="min-w-0 flex-1">
                <div className="truncate font-semibold">{s.title}</div>
                <div className="text-xs text-muted-foreground">
                  {formatDate(s.start_date)} – {formatDate(addDays(s.start_date, s.days - 1))} · {s.days} hari
                </div>
              </Link>
              <Badge variant="secondary">{s.class_count} Kelas</Badge>
              
              {/* Hapus cuma buat Admin */}
              {!isTrainer && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive"><Trash2 className="h-4 w-4" /></Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Hapus jadwal "{s.title}"?</AlertDialogTitle>
                      <AlertDialogDescription>Semua sesi dan riwayat perubahan pada jadwal ini ikut terhapus.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction onClick={() => remove.mutate(s.id)}>Hapus</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              <Button asChild variant="outline" size="sm">
                <Link to="/jadwal/$id" params={{ id: s.id }}>Buka <ChevronRight className="h-4 w-4" /></Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
