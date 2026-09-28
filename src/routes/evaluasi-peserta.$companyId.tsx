import { createFileRoute } from "@tanstack/react-router";
import { EvalForm } from "@/components/EvalForm";

export const Route = createFileRoute("/evaluasi-peserta/$companyId")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Evaluasi Trainer Training" },
      { name: "description", content: "Isi evaluasi anonim untuk trainer training K3/HSE — tanpa login, tanpa email." },
      { property: "og:title", content: "Evaluasi Trainer Training" },
      { property: "og:description", content: "Isi evaluasi anonim untuk trainer training K3/HSE — tanpa login, tanpa email." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EvalPesertaPage,
});

function EvalPesertaPage() {
  const { companyId } = Route.useParams();
  return <EvalForm code={companyId} />;
}
