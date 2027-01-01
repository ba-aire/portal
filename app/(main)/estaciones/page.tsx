import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { Pagina } from "@/components/pagina";
import { Card, CardContent } from "@/components/ui/card";
import { CODIGOS_ESTACION, ESTACIONES, urlEstacion } from "@/lib/estaciones";

export const metadata: Metadata = {
  title: "BA Aire - Estaciones",
  description: "Estaciones de monitoreo atmosférico",
};

export default function EstacionesPage() {
  return (
    <Pagina
      encabezado={<PageHeader title="Estaciones de Monitoreo Atmosférico" />}
    >
      <Card className="w-full max-w-[300px]">
        <CardContent className="flex flex-col gap-4 pt-6">
          {CODIGOS_ESTACION.map((codigo) => (
            <Link key={codigo} href={urlEstacion(codigo)}>
              {ESTACIONES[codigo].nombre}
            </Link>
          ))}
        </CardContent>
      </Card>
    </Pagina>
  );
}
