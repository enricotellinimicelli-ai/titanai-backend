"use client";
import { createBrowserClient } from "@supabase/ssr";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export { cloudConfigured } from "./config";
export const supabase = () => (url && key ? createBrowserClient(url, key) : null);
