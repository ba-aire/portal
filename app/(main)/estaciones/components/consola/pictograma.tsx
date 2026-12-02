// Pictograma de línea de cada familia de chasis, para el encabezado de la
// tarjeta. El frente completo, con sus sombras, está en la vista "Frentes".

type Familia = "thermo" | "serinus" | "teledyne" | "bam";

const TRAZOS: Record<Familia, React.ReactNode> = {
  thermo: (
    <>
      <rect x="3" y="4" width="114" height="42" rx="2" />
      <path d="M12 4v42M108 4v42" />
      <rect x="50" y="10" width="50" height="24" rx="1.5" />
      <path d="M54 40h8M66 40h8M78 40h8M90 40h8" />
      <rect x="18" y="29" width="24" height="8" rx="1" />
      <path d="M19 15h22" />
    </>
  ),
  serinus: (
    <>
      <rect x="3" y="4" width="114" height="42" rx="9" />
      <path d="M24 10h84v30H36Z" />
      <rect x="44" y="15" width="32" height="18" rx="1" />
      <path d="M88 16h2M95 16h2M102 16h2M88 23h2M95 23h2M102 23h2M88 30h2M95 30h2M102 30h2" />
      <circle cx="12" cy="15" r="2.5" />
    </>
  ),
  teledyne: (
    <>
      <rect x="3" y="4" width="114" height="42" rx="2" />
      <path d="M4 6h14l7 10v18l-7 10H4" />
      <path d="M36 6h74l6 10v18l-6 10H36l-7-10V16Z" />
      <rect x="50" y="13" width="44" height="22" rx="1" />
      <path d="M60 40h24" />
    </>
  ),
  bam: (
    <>
      <rect x="3" y="2" width="114" height="46" rx="2" />
      <path d="M9 10h102M9 40h102" />
      <rect x="36" y="14" width="44" height="15" rx="1" />
      <path d="M40 34h6M52 34h6M64 34h6M76 34h6" />
      <path d="M92 18h6M92 26h6M89 22h3M98 22h3" />
    </>
  ),
};

export function Pictograma({ familia }: { familia: Familia | null }) {
  if (!familia) {
    return (
      <div className="cs-picto cs-picto-desconocido" aria-hidden="true">
        ?
      </div>
    );
  }
  return (
    <div className="cs-picto" aria-hidden="true">
      <svg
        aria-hidden="true"
        width="50"
        height="21"
        viewBox="0 0 120 50"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      >
        {TRAZOS[familia]}
      </svg>
    </div>
  );
}
