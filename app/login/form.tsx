"use client";

import { EyeIcon, EyeOffIcon, Loader2 } from "lucide-react";
import { useActionState, useState } from "react";
import { login } from "@/app/actions/auth/";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function SubmitButton({ isPending }: { isPending: boolean }) {
  return (
    <Button
      disabled={isPending}
      type="submit"
      className={cn(
        "font-bold w-full bg-(--button-bkg) hover:bg-(--button-hover) hover:border-(--button-hover-border) border border-secondary text-primary",
      )}
    >
      {isPending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Ingresando…
        </>
      ) : (
        "Ingresar"
      )}
    </Button>
  );
}

// Rojo oscuro: el red-500 de antes no llegaba a 4,5:1 sobre el fondo de la tarjeta.
const ERROR = "text-sm font-medium text-red-700";

export function LoginForm() {
  const [state, action, isPending] = useActionState(login, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const errorCorreo = state?.errors?.email?.[0];
  // Las reglas de la contraseña no se cuentan al ingresar: sólo que no sirve.
  const errorClave = state?.errors?.password ? "Contraseña incorrecta." : null;
  const errorGeneral = state?.success === false ? state.message : null;

  return (
    <Card
      className={cn(
        "w-full max-w-[350px] border-(--card-border) bg-(--card) shadow-md",
      )}
    >
      <CardHeader>
        <h1 className="text-center font-semibold leading-none tracking-tight">
          Ingresá con tu correo
        </h1>
      </CardHeader>
      <CardContent>
        {/* React vacía el formulario al enviarlo y lo vuelve a su
            defaultValue: el correo vuelve en el estado para no perderlo. */}
        <form action={action} noValidate>
          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              required
              defaultValue={state?.email}
              aria-invalid={errorCorreo ? true : undefined}
              aria-describedby={errorCorreo ? "email-error" : undefined}
            />
            {errorCorreo && (
              <p id="email-error" className={ERROR}>
                {errorCorreo}
              </p>
            )}
          </div>

          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="password">Contraseña</Label>
            <div className="relative">
              <Input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                className="pr-11"
                aria-invalid={errorClave ? true : undefined}
                aria-describedby={errorClave ? "password-error" : undefined}
              />
              <button
                type="button"
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-neutral-600 hover:text-neutral-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={
                  showPassword
                    ? "Ocultar la contraseña"
                    : "Mostrar la contraseña"
                }
                aria-pressed={showPassword}
                title={
                  showPassword
                    ? "Ocultar la contraseña"
                    : "Mostrar la contraseña"
                }
              >
                {showPassword ? (
                  <EyeOffIcon className="h-5 w-5" aria-hidden />
                ) : (
                  <EyeIcon className="h-5 w-5" aria-hidden />
                )}
              </button>
            </div>
            {errorClave && (
              <p id="password-error" className={ERROR}>
                {errorClave}
              </p>
            )}
          </div>
          <div role="alert" className="min-h-0">
            {errorGeneral && (
              <p className={cn(ERROR, "mb-3")}>{errorGeneral}</p>
            )}
          </div>
          <SubmitButton isPending={isPending} />
        </form>
      </CardContent>
      <CardFooter>
        <p className="w-full text-center text-xs text-neutral-700">
          ¿Olvidaste tu contraseña? Pedile a un administrador del portal que la
          restablezca.
        </p>
      </CardFooter>
    </Card>
  );
}
