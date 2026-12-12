import { getPool } from "./db";
import { createAppAuth } from "./auth-config";
let instance: ReturnType<typeof createAppAuth> | undefined;
export function getAuth() {
  return (instance ??= createAppAuth(getPool(), process.env));
}
