import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;

export const supabase = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);

export const supabasePublic = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
