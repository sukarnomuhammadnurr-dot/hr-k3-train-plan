import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { toPng } from "html-to-image";

export function exportExcel(filename: string, sheets: { name: string; rows: (string | number)[][] }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    ws["!cols"] = (s.rows[0] ?? []).map((_, i) => ({
      wch: Math.min(40, Math.max(...s.rows.map((r) => String(r[i] ?? "").length), 8) + 2),
    }));
    XLSX.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
  }
  XLSX.writeFile(wb, `${filename}.xlsx`);
}

export function exportPdf(
  filename: string,
  title: string,
  subtitle: string,
  tables: { heading?: string; head: string[]; body: (string | number)[][] }[],
  imageDataUrl?: string,
) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFontSize(16);
  doc.setTextColor(30, 64, 175);
  doc.text(title, 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(subtitle, 14, 22);
  let y = 28;
  if (imageDataUrl) {
    const w = 260;
    const h = 90;
    doc.addImage(imageDataUrl, "PNG", 14, y, w, h);
    y += h + 6;
  }
  for (const t of tables) {
    if (t.heading) {
      if (y > 170) {
        doc.addPage();
        y = 16;
      }
      doc.setFontSize(12);
      doc.setTextColor(30, 64, 175);
      doc.text(t.heading, 14, y);
      y += 3;
    }
    autoTable(doc, {
      startY: y,
      head: [t.head],
      body: t.body.map((r) => r.map(String)),
      styles: { fontSize: 8, cellPadding: 1.8 },
      headStyles: { fillColor: [37, 99, 235] },
      alternateRowStyles: { fillColor: [239, 246, 255] },
      margin: { left: 14, right: 14 },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = (doc as any).lastAutoTable.finalY + 8;
  }
  doc.save(`${filename}.pdf`);
}

export async function captureNode(node: HTMLElement) {
  return toPng(node, { backgroundColor: "#ffffff", pixelRatio: 2 });
}

export async function downloadPng(node: HTMLElement, filename: string) {
  const url = await captureNode(node);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}.png`;
  a.click();
}

export async function exportWebViewPdf(filename: string, pages: HTMLElement[]) {
  if (pages.length === 0) throw new Error("Tampilan jadwal belum siap diunduh");

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 8;
  const maxWidth = pageWidth - margin * 2;
  const maxHeight = pageHeight - margin * 2;

  for (const [index, page] of pages.entries()) {
    if (index > 0) doc.addPage("a4", "landscape");
    const image = await toPng(page, {
      backgroundColor: "#ffffff",
      cacheBust: true,
      pixelRatio: 2,
      width: page.offsetWidth,
      height: page.offsetHeight,
    });
    const ratio = Math.min(maxWidth / page.offsetWidth, maxHeight / page.offsetHeight);
    const width = page.offsetWidth * ratio;
    const height = page.offsetHeight * ratio;
    doc.addImage(image, "PNG", (pageWidth - width) / 2, margin, width, height, undefined, "FAST");
  }

  doc.save(`${filename}_tampilan_web.pdf`);
}

/** Capture tall nodes and split them over as many A4 portrait pages as needed (keeps the on-screen design). */
export async function exportLongPdf(filename: string, nodes: HTMLElement[]) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const m = 8;
  const w = pw - m * 2;
  const usable = ph - m * 2;
  let first = true;
  for (const node of nodes) {
    const img = await toPng(node, { backgroundColor: "#ffffff", cacheBust: true, pixelRatio: 2, width: node.offsetWidth, height: node.offsetHeight });
    const h = (node.offsetHeight * w) / node.offsetWidth;
    for (let y = 0; y < h; y += usable) {
      if (!first) doc.addPage("a4", "portrait");
      first = false;
      doc.addImage(img, "PNG", m, m - y, w, h, undefined, "FAST");
      // mask overflow above/below the printable area
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pw, m, "F");
      doc.rect(0, ph - m, pw, m, "F");
    }
  }
  doc.save(`${filename}.pdf`);
}

// ================= Unified document engine (Preview = PDF = Print) =================
export type PaperSize = "a4" | "f4" | "letter";
export type DocFormat = { size: PaperSize; orientation: "portrait" | "landscape"; margin: "normal" | "sempit" };
const PAPER: Record<PaperSize, [number, number]> = { a4: [210, 297], f4: [215, 330], letter: [215.9, 279.4] };

/** Render each [data-doc-page] node into a jsPDF; tall nodes are split over several pages. */
export async function buildPdf(nodes: HTMLElement[], fmt: DocFormat) {
  if (!nodes.length) throw new Error("Dokumen belum siap");
  const [a, b] = PAPER[fmt.size];
  const format: [number, number] = [a, b];
  const doc = new jsPDF({ orientation: fmt.orientation, unit: "mm", format });
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  const m = fmt.margin === "normal" ? 12 : 6;
  const w = pw - m * 2;
  const usable = ph - m * 2;
  let first = true;
  let pageNo = 0;
  for (const node of nodes) {
    const img = await toPng(node, { backgroundColor: "#ffffff", cacheBust: true, pixelRatio: 2, width: node.offsetWidth, height: node.offsetHeight });
    let dw = w;
    let h = (node.offsetHeight * dw) / node.offsetWidth;
    // Fit short pages entirely on one sheet (shrink) when they only slightly overflow
    if (h > usable && h < usable * 1.25) { dw = (w * usable) / h; h = usable; }
    const x = m + (w - dw) / 2;
    for (let y = 0; y < h - 0.5; y += usable) {
      if (!first) doc.addPage(format, fmt.orientation);
      first = false;
      pageNo++;
      doc.addImage(img, "PNG", x, m - y, dw, h, undefined, "FAST");
      doc.setFillColor(255, 255, 255);
      doc.rect(0, 0, pw, m, "F");
      doc.rect(0, ph - m, pw, m, "F");
    }
  }
  const total = pageNo;
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(120);
    doc.text(`Halaman ${i} dari ${total}`, pw - m, ph - m / 2 + 1, { align: "right" });
  }
  return doc;
}

export async function savePdf(filename: string, nodes: HTMLElement[], fmt: DocFormat) {
  (await buildPdf(nodes, fmt)).save(`${filename}.pdf`);
}

/** Print exactly the generated PDF (no sidebar/menus), via a hidden iframe. */
export async function printPdf(nodes: HTMLElement[], fmt: DocFormat) {
  const doc = await buildPdf(nodes, fmt);
  const url = URL.createObjectURL(doc.output("blob"));
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  iframe.src = url;
  document.body.appendChild(iframe);
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch {
      window.open(url, "_blank");
    }
    setTimeout(() => { iframe.remove(); URL.revokeObjectURL(url); }, 60_000);
  };
}
