import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sun, Sunset, Link2, Info } from "lucide-react";
import { PageHeader } from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { materialsQuery } from "@/lib/queries";
import type { Material } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/program")({
  head: () => ({
    meta: [
      { title: "Program Training — TrainPlan" },
      { name: "description", content: "Struktur program training harian K3/HSE: materi pagi dan siang beserta jam pelaksanaan." },
      { property: "og:title", content: "Program Training — TrainPlan" },
      { property: "og:description", content: "Struktur program training harian K3/HSE: materi pagi dan siang beserta jam pelaksanaan." },
    ],
  }),
  component: ProgramPage,
});

function MaterialList({ items, showClass }: { items: Material[]; showClass?: boolean }) {
  return (
    <ol className="relative space-y-3 border-l-2 border-primary/20 pl-6">
      {items.map((m) => (
        <li key={m.id} className="relative">
          <span className="absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 border-card bg-primary" />
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-primary-soft px-2 py-0.5 font-mono text-xs font-semibold text-primary">
              {m.start_time} – {m.end_time}
            </span>
            {showClass && m.class_scope && <Badge variant="outline">Kelas {m.class_scope} (mode 2 kelas)</Badge>}
            {m.role_key === "ketinggian_env" && (
              <Badge className="gap-1 bg-warning text-warning-foreground hover:bg-warning"><Link2 className="h-3 w-3" /> Trainer sama</Badge>
            )}
          </div>
          <div className="mt-1 font-medium">{m.name}</div>
        </li>
      ))}
    </ol>
  );
}

function ProgramPage() {
  const { data: materials = [] } = useQuery(materialsQuery);
  const pagi = materials.filter((m) => m.period === "pagi");
  const siang = materials.filter((m) => m.period === "siang");

  return (
    <div>
      <PageHeader title="Program Training" description="Struktur materi training harian yang digunakan sebagai dasar generate jadwal." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sun className="h-5 w-5 text-warning" /> Materi Pagi</CardTitle>
          </CardHeader>
          <CardContent><MaterialList items={pagi} /></CardContent>
        </Card>
        <Card className="shadow-card border-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sunset className="h-5 w-5 text-primary" /> Materi Siang</CardTitle>
          </CardHeader>
          <CardContent><MaterialList items={siang} showClass /></CardContent>
        </Card>
      </div>

      <Card className="shadow-card mt-4 border-0 bg-primary-soft/60">
        <CardContent className="flex gap-3 p-5 text-sm">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-1">
            <p className="font-semibold text-primary-deep">Aturan Program</p>
            <ul className="list-disc space-y-1 pl-4 text-foreground/80">
              <li>Trainer yang mengisi <b>Bekerja di Ketinggian &amp; Pengelasan</b> wajib melanjutkan <b>Environmental</b> (trainer harus sama).</li>
              <li>Trainer <b>Safety Riding</b> juga mengisi <b>Post Test Safety</b> dan <b>Pembagian Makan Siang</b>.</li>
              <li>Mode 1 kelas: seluruh materi pagi dan siang diberikan ke satu kelas.</li>
              <li>Mode 2 kelas: materi pagi sama untuk Kelas A dan B dengan trainer berbeda; siang Kelas A mendapat Pengoperasian Alat Berat, Kelas B mendapat Bekerja di Ketinggian &amp; Pengelasan dilanjutkan Environmental.</li>
              <li>Trainer sesi siang selalu mendapat jadwal materi pagi di hari yang sama.</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
