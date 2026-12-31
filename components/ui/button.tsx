import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    // Colores de marca (ver la skill sirca-design): primary azul oscuro,
    // secondary turquesa, accent amarillo. El botón principal va en amarillo con un
    // borde más oscuro (el amarillo solo tiene 1,5 sobre blanco). Sobre
    // turquesa/amarillo, texto azul.
    variants: {
      variant: {
        default:
          "border border-accion-borde bg-accion text-primary shadow-sm hover:bg-accion-hover",
        // Lo elegido (el índice del ICA) y los controles que no son la acción
        // principal de la pantalla (su reproductor de horas).
        navy: "bg-primary text-primary-foreground shadow-sm hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90",
        outline:
          "border border-primary/25 bg-white text-primary shadow-xs hover:bg-secondary/20",
        secondary: "bg-secondary text-primary shadow-xs hover:bg-secondary/80",
        accent: "bg-accent text-primary shadow-xs hover:bg-accent/90 font-bold",
        ghost: "text-primary hover:bg-secondary/20",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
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
