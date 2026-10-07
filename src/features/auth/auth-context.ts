import { createContext, useContext } from "react";
import type { User } from "@supabase/supabase-js";
export type AuthState = {
  user: User | null;
  status: "loading" | "signedOut" | "signedIn";
  error: string | null;
  signIn: (next?: string) => Promise<void>;
  signOut: () => Promise<void>;
};
export const AuthContext = createContext<AuthState | null>(null);
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("AuthProvider is missing");
  return value;
}
