import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { FileSpreadsheet, FileText, Loader2, Printer, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AppLogo } from "@/components/AppLayout";
import { useSettings } from "@/lib/appearance";
import { printPdf, savePdf, type DocFormat } from "@/lib/export";

export const docWidth = (f: DocFormat) => (f.orientation === "landscape" ? 1120 : 760);

export function DocFormatControls({ value, onChange }: { value: DocFormat; onChange: (f: DocFormat) => void }) {
  const sel = (label: string, v: string, set: (v: string) => void, items: [string, string][]) => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Select value={v} onValueChange={set}>
        <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
        <SelectContent>{items.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
  return (
    <div className="flex flex-wrap gap-3">
      {sel("Ukuran kertas", value.size, (s) => onChange({ ...value, size: s as DocFormat["size"] }), [["a4", "A4"], ["f4", "F4"], ["letter", "Letter"]])}
      {sel("Orientasi", value.orientation, (s) => onChange({ ...value, orientation: s as DocFormat["orientation"] }), [["portrait", "Portrait"], ["landscape", "Landscape"]])}
      {sel("Margin", value.margin, (s) => onChange({ ...value, margin: s as DocFormat["margin"] }), [["normal", "Normal"], ["sempit", "Sempit"]])}
    </div>
  );
}

/** Company header used by every exported document. */
export function DocHeader({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  const company = useSettings();
  return (
    <div className="mb-5 flex items-center justify-between gap-6 border-b-2 border-primary pb-4">
      <div className="flex items-center gap-4">
        {company?.logo_url ? <img src={company.logo_url} alt="Logo" className="h-14 w-14 object-contain" /> : <AppLogo className="h-14 w-14" />}
        <div>
          <p className="text-sm font-semibold text-muted-foreground">{company?.name ?? "TrainPlan"}{company?.code ? ` · ${company.code}` : ""}</p>
          <h1 className="text-2xl font-bold text-primary-deep">{title}</h1>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="text-right text-sm">{right}</div>}
    </div>
  );
}

export function DocFooter() {
  const company = useSettings();
  return (
    <div className="mt-6 flex justify-between border-t pt-2 text-[11px] text-muted-foreground">
      <span>{company?.name ?? "TrainPlan"}{company?.address ? ` · ${company.address}` : ""}</span>
      <span>Dicetak {new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })} · TrainPlan</span>
    </div>
  );
}

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  filename: string;
  defaultFormat: DocFormat;
  /** Short info shown above the preview (periode, jumlah data, filter). */
  summary?: ReactNode;
  onExcel?: () => void;
  /** Render the document; every page element must carry the data-doc-page attribute. */
  children: (fmt: DocFormat) => ReactNode;
};

export function DocumentPreview({ open, onOpenChange, title, filename, defaultFormat, summary, onExcel, children }: Props) {
  const [fmt, setFmt] = useState<DocFormat>(defaultFormat);
  const [busy, setBusy] = useState<"pdf" | "print" | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const nodes = () => [...(ref.current?.querySelectorAll<HTMLElement>("[data-doc-page]") ?? [])];
  const run = async (kind: "pdf" | "print") => {
    setBusy(kind);
    try {
      if (kind === "pdf") { await savePdf(filename, nodes(), fmt); toast.success("PDF berhasil diunduh"); }
      else await printPdf(nodes(), fmt);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Dokumen gagal dibuat");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[94vh] max-w-6xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preview Dokumen — {title}</DialogTitle>
          <DialogDescription>Periksa dokumen terlebih dahulu. File baru dibuat setelah Anda menekan tombol di bawah.</DialogDescription>
        </DialogHeader>
        <div className="sticky top-0 z-10 -mx-2 space-y-3 rounded-lg border bg-background p-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" className="gap-2" disabled={!!busy} onClick={() => run("pdf")}>
              {busy === "pdf" ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />} Download PDF
            </Button>
            {onExcel && (
              <Button size="sm" variant="outline" className="gap-2" onClick={() => { onExcel(); toast.success("Excel berhasil diunduh"); }}>
                <FileSpreadsheet className="h-4 w-4 text-success" /> Download Excel
              </Button>
            )}
            <Button size="sm" variant="outline" className="gap-2" disabled={!!busy} onClick={() => run("print")}>
              {busy === "print" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print
            </Button>
            <Button size="sm" variant="ghost" className="ml-auto gap-2" onClick={() => onOpenChange(false)}>
              <X className="h-4 w-4" /> Tutup Preview
            </Button>
          </div>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <DocFormatControls value={fmt} onChange={setFmt} />
            {summary && <div className="text-xs text-muted-foreground">{summary}</div>}
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg bg-muted/50 p-4">
          <div ref={ref} className="mx-auto space-y-4" style={{ width: docWidth(fmt) }}>
            {children(fmt)}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
