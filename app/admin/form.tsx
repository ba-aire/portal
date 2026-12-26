"use client";

import { EyeIcon, EyeOffIcon, Loader2 } from "lucide-react";
import {
  type ChangeEvent,
  useActionState,
  useCallback,
  useEffect,
  useState,
} from "react";
import { z } from "zod";
import { register } from "@/app/actions/auth/";
import { BotonInactivo } from "@/components/boton-inactivo";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  RegisterFormSchema,
  type RegisterFormState,
} from "@/lib/auth/form-validations";

function SubmitButton({
  isPending,
  isValid,
}: {
  isPending: boolean;
  isValid: boolean;
}) {
  return (
    <BotonInactivo
      type="submit"
      className="w-full"
      disabled={isPending}
      motivoInactivo={
        isValid
          ? null
          : "Completá los campos: hay datos que faltan o no son válidos."
      }
    >
      {isPending ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Registrando…
        </>
      ) : (
        "Registrar usuario"
      )}
    </BotonInactivo>
  );
}

type FieldName = "name" | "lastName" | "email" | "password" | "role";

export function RegisterForm() {
  // Uso useActionState para manejar el estado del formulario
  const [state, action, isPending] = useActionState(register, undefined);
  // isValid y localErrors solo nos sirven para habilitar/deshabilitar el botón de "ingresar"
  const [isValid, setIsValid] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    lastName: "",
    email: "",
    password: "",
    role: "",
  });
  const [localErrors, setLocalErrors] = useState<RegisterFormState>({
    errors: {
      name: [],
      lastName: [],
      email: [],
      password: [],
      role: [],
    },
  });

  const validateField = (name: FieldName, value: string) => {
    try {
      // Corregimos la validación según el campo específico
      switch (name) {
        case "name":
          RegisterFormSchema.pick({ name: true }).parse({ name: value });
          break;
        case "lastName":
          RegisterFormSchema.pick({ lastName: true }).parse({
            lastName: value,
          });
          break;
        case "email":
          RegisterFormSchema.pick({ email: true }).parse({ email: value });
          break;
        case "password":
          RegisterFormSchema.pick({ password: true }).parse({
            password: value,
          });
          break;
        case "role":
          RegisterFormSchema.pick({ role: true }).parse({ role: value });
          break;
      }
      setFormData((prev) => ({ ...prev, [name]: value }));

      setLocalErrors((prev) => ({
        errors: {
          ...prev?.errors,
          [name]: [],
        },
      }));
    } catch (error) {
      if (error instanceof z.ZodError) {
        const { fieldErrors } = error.flatten((issue) => issue.message) as {
          fieldErrors: Partial<Record<FieldName, string[]>>;
          formErrors: string[];
        };
        setLocalErrors((prev) => ({
          errors: {
            ...prev?.errors,
            [name]: fieldErrors[name] || [],
          },
        }));
      }
      setFormData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    validateField(name as FieldName, value);
    setIsValid(
      RegisterFormSchema.safeParse({
        ...formData,
        [name]: value,
      }).success,
    );
  };

  const handleSelectChange = (value: string) => {
    validateField("role", value);
    setIsValid(
      RegisterFormSchema.safeParse({
        ...formData,
        role: value,
      }).success,
    );
  };

  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      lastName: "",
      email: "",
      password: "",
      role: "",
    });
    setIsValid(false);
    setLocalErrors({
      errors: {
        name: [],
        lastName: [],
        email: [],
        password: [],
        role: [],
      },
    });
  }, []);

  // Los campos son controlados: React no los vacía al enviar, así que un error
  // del servidor (correo repetido) no obliga a escribir todo de nuevo. Se vacían
  // sólo cuando el usuario quedó registrado.
  useEffect(() => {
    if (state?.success) {
      resetForm();
    }
  }, [state, resetForm]);

  return (
    <Card className="w-full max-w-[350px]">
      <CardHeader>
        <CardTitle>Nuevo usuario</CardTitle>
        <CardDescription>
          Con su correo, una contraseña inicial y sus permisos.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action}>
          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="name">Nombre</Label>
            <Input
              id="name"
              name="name"
              value={formData.name}
              autoComplete="off"
              aria-invalid={
                (localErrors?.errors?.name?.length ?? 0) > 0 || undefined
              }
              aria-describedby="name-error"
              onChange={handleInputChange}
              className={`w-full ${
                (localErrors?.errors?.name?.length ?? 0) > 0
                  ? "border-red-600 focus-visible:ring-red-600"
                  : ""
              }`}
            />
            <div id="name-error">
              {localErrors?.errors?.name?.map((error) => (
                <p key={error} className="text-sm text-red-700">
                  {error}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="lastName">Apellido</Label>
            <Input
              id="lastName"
              name="lastName"
              value={formData.lastName}
              autoComplete="off"
              aria-invalid={
                (localErrors?.errors?.lastName?.length ?? 0) > 0 || undefined
              }
              aria-describedby="lastName-error"
              onChange={handleInputChange}
              className={`w-full ${
                (localErrors?.errors?.lastName?.length ?? 0) > 0
                  ? "border-red-600 focus-visible:ring-red-600"
                  : ""
              }`}
            />
            <div id="lastName-error">
              {localErrors?.errors?.lastName?.map((error) => (
                <p key={error} className="text-sm text-red-700">
                  {error}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="email">Correo</Label>
            <Input
              id="email"
              name="email"
              type="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              autoComplete="off"
              value={formData.email}
              aria-invalid={
                (localErrors?.errors?.email?.length ?? 0) > 0 || undefined
              }
              aria-describedby="email-error"
              onChange={handleInputChange}
              className={`w-full ${
                (localErrors?.errors?.email?.length ?? 0) > 0
                  ? "border-red-600 focus-visible:ring-red-600"
                  : ""
              }`}
            />
            <div id="email-error">
              {localErrors?.errors?.email?.map((error) => (
                <p key={error} className="text-sm text-red-700">
                  {error}
                </p>
              ))}
            </div>
          </div>

          <div className="relative flex flex-col space-y-1.5 my-4">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              name="password"
              value={formData.password}
              autoComplete="new-password"
              aria-invalid={
                (localErrors?.errors?.password?.length ?? 0) > 0 || undefined
              }
              aria-describedby="password-error"
              type={showPassword ? "text" : "password"}
              onChange={handleInputChange}
              className={`w-full pr-11 ${
                (localErrors?.errors?.password?.length ?? 0) > 0
                  ? "border-red-600 focus-visible:ring-red-600"
                  : ""
              }`}
            />
            <button
              type="button"
              className="absolute right-0 top-[1.625rem] flex h-9 w-10 items-center justify-center rounded-r-md text-neutral-600 hover:text-neutral-900 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={
                showPassword ? "Ocultar la contraseña" : "Mostrar la contraseña"
              }
              aria-pressed={showPassword}
              title={
                showPassword ? "Ocultar la contraseña" : "Mostrar la contraseña"
              }
            >
              {showPassword ? (
                <EyeOffIcon className="h-5 w-5" aria-hidden />
              ) : (
                <EyeIcon className="h-5 w-5" aria-hidden />
              )}
            </button>
            <div id="password-error">
              {localErrors?.errors?.password?.map((error) => (
                <p key={error} className="text-sm text-red-700">
                  {error}
                </p>
              ))}
            </div>
          </div>

          <div className="flex flex-col space-y-1.5 my-4">
            <Label htmlFor="role">Permisos de acceso</Label>
            <Select
              name="role"
              value={formData.role}
              onValueChange={(value) => handleSelectChange(value)}
            >
              <SelectTrigger id="role">
                <SelectValue placeholder="Elegí los permisos" />
              </SelectTrigger>
              <SelectContent position="popper">
                <SelectItem value="VIEWER">
                  Lectura: ve todo, no registra
                </SelectItem>
                <SelectItem value="EDITOR">
                  Edición: registra revisiones, cargas e inventario
                </SelectItem>
                <SelectItem value="ADMIN">
                  Administración: además, crea usuarios
                </SelectItem>
              </SelectContent>
            </Select>
            <div id="role-error">
              {localErrors?.errors?.role?.map((error) => (
                <p key={error} className="text-sm text-red-700">
                  {error}
                </p>
              ))}
            </div>
          </div>

          <SubmitButton isPending={isPending} isValid={isValid} />
        </form>
      </CardContent>
      <CardFooter role="status" className="flex justify-between">
        {state?.success && (
          <p className="text-sm font-medium text-emerald-800">
            Usuario registrado: {state.data?.name}.
          </p>
        )}
        {!state?.success && state?.message && (
          <p className="text-sm font-medium text-red-700">{state.message}</p>
        )}
      </CardFooter>
    </Card>
  );
}
