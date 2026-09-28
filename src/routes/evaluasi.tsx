import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { EvalForm } from "@/components/EvalForm";

export const Route = createFileRoute("/evaluasi")({
  ssr: false,
  validateSearch: z.object({ c: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Evaluasi Trainer Training" },
      { name: "description", content: "Isi evaluasi anonim untuk trainer training K3/HSE." },
      { property: "og:title", content: "Evaluasi Trainer Training" },
      { property: "og:description", content: "Isi evaluasi anonim untuk trainer training K3/HSE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvalPage,
});

function EvalPage() {
  const { c: code } = Route.useSearch();
  return <EvalForm code={code ?? ""} />;
}
