import { createClient } from '@supabase/supabase-js';

// No Vercel, você vai cadastrar essas variáveis na aba "Environment Variables"
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);