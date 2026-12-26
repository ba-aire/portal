// El CSS de MapLibre sale del paquete instalado, no de unpkg.com. Traerlo por CDN
// en runtime deja que un tercero inyecte estilos en toda la app —y el CSS puede
// exfiltrar datos vía selectores de atributo con background-image—, además de
// obligar al CSP a permitir un origen externo en style-src.
import { IBM_Plex_Sans } from "next/font/google";
import SonnerToaster from "@/components/sonner-toaster";
import "maplibre-gl/dist/maplibre-gl.css";
import "./globals.css";

// La letra de todo el portal (BAIRE-164). next/font la descarga en el build y la sirve
// el portal: el CSP solo admite fuentes propias y la VM no sale a internet. La toma
// `--font-sans` en globals.css.
const plex = IBM_Plex_Sans({ subsets: ["latin"], variable: "--font-plex" });

export const metadata = {
  title: "BA Aire - Inicio",
  description: "Sistema de Gestión de la Red de Calidad del Aire.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      className={`${plex.variable} bg-(--secondary-bg-1) overflow-hidden`}
    >
      <body>
        {children}
        {/* Un solo lugar para los avisos de toda la app: antes cada página
            ponía el suyo, y las que no lo ponían (Descargas, ICA, el admin)
            perdían sus toasts sin mostrarlos. */}
        <SonnerToaster />
      </body>
    </html>
  );
}
