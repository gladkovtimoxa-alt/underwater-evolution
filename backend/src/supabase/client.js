import { createClient as createSupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || 'https://your-project.supabase.co';
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || '';

export const createClient = () => {
  return createSupabaseClient(supabaseUrl, supabaseAnonKey);
};

export default { createClient };
