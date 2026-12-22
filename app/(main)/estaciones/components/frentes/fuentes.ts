import { Archivo_Black, Share_Tech_Mono, VT323 } from "next/font/google";

// next/font las descarga en el build y las sirve desde el portal: el CSP solo
// admite fuentes propias (font-src 'self') y en la VM no hay salida a Google.
const lcd = Share_Tech_Mono({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-lcd",
});
const serinus = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-serinus",
});
const marca = Archivo_Black({
  weight: "400",
  subsets: ["latin"],
  variable: "--fa-fuente-marca",
});

/** Las clases con las variables de las fuentes: van en la raíz de la página. */
export const FUENTES_FRENTE = `${lcd.variable} ${serinus.variable} ${marca.variable}`;
