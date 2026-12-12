import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BA Aire - Consulta de datos",
};

export default function DatosLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
