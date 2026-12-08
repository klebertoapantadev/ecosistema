export interface RolOpcionDef {
  clave: string;
  nombre: string;
  nivel?: number;
}

export type ModoRol = string;

export const ROLES_DEFAULT: RolOpcionDef[] = [
  { clave: "CLIENTE", nombre: "Cliente Tranqi", nivel: 10 },
  { clave: "OPERADOR", nombre: "Operador Tranqi", nivel: 30 },
  { clave: "ABOGADO", nombre: "Abogado Tranqi", nivel: 50 },
  { clave: "ADMINISTRADOR", nombre: "Admin Tranqi", nivel: 80 },
  { clave: "SUPERADMIN", nombre: "SuperAdmin de Plataforma", nivel: 100 }
];
