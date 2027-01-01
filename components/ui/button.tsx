import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    // Colores de marca (ver la skill sirca-design): primary azul oscuro,
    // secondary turquesa, accent amarillo. Sobre turquesa/amarillo, texto azul oscuro.
    // Cuál va en cada caso (BAIRE-187), de más a menos peso:
    //   default      la acción principal de la pantalla o del diálogo: una sola.
    //   outline      las demás acciones, las que no se repiten en cada fila.
    //   ghost        las que se repiten (las de una fila) y las menores (Limpiar, Editar).
    //   destructive  solo el botón que confirma algo que saca o anula.
    // Los secundarios (outline, ghost, link) van en `accion`, el azul de lo que se toca.
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
        outline:
          "border border-accion/45 bg-white text-accion shadow-xs hover:bg-secondary/20",
        secondary: "bg-secondary text-primary shadow-xs hover:bg-secondary/80",
        accent: "bg-accent text-primary shadow-xs hover:bg-accent/90 font-bold",
        ghost: "text-accion hover:bg-secondary/20",
        link: "text-accion underline-offset-4 hover:underline",
        // Lo que se ve como botón pero no es una acción va en navy, no en el azul de
        // las acciones: un campo que abre un popover (fechas, estaciones, mes)…
        campo:
          "border border-input bg-white font-normal text-primary shadow-xs hover:bg-secondary/20",
        // …y una opción entre otras (un día, un mes, el índice del ICA).
        opcion: "text-primary hover:bg-secondary/20",
      },
      size: {
        default: "h-9 px-4 py-2",
        // 36 px: los botones de un diálogo. 32 px (sm): los de una página, a la
        // altura de los campos. 28 px (xs): los que se repiten en cada fila.
        sm: "h-8 rounded-md px-3 text-[13px]",
        xs: "h-7 gap-1.5 rounded-md px-2 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    // El texto va en un <span> recortado a la altura de las mayúsculas
    // (`text-box: trim-both cap alphabetic`): así el centrado del flex alinea
    // las letras con el ícono. Sin recorte, la caja de la línea incluye el
    // espacio de los descendentes y el texto quedaba 1-2 px más arriba que el
    // ícono. Un navegador sin `text-box` (Firefox) lo deja como antes. Con
    // `asChild` el hijo es del que llama y no se toca.
    const children = asChild
      ? props.children
      : React.Children.map(props.children, (hijo) =>
          typeof hijo === "string" || typeof hijo === "number" ? (
            <span className="[text-box:trim-both_cap_alphabetic]">{hijo}</span>
          ) : (
            hijo
          ),
        );
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      >
        {children}
      </Comp>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
