import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BA Aire - Descarga de datos",
};

export default function DescargasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
