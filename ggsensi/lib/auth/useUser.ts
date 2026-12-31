"use client";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { supabase } from "./client";

/** undefined while loading, null when signed out or cloud is not configured. */
export function useUser(): User | null | undefined {
  const [client] = useState(supabase);
  const [user, setUser] = useState<User | null | undefined>(client ? undefined : null);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, [client]);
  return user;
}
