import { createClient } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../../constants/supabase/SupabaseConfig.js'

/**
 * The browser's Supabase client, used only to sign in to the console. The key is
 * public; the server checks the session on every read.
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    // Sign-in is by password only; no provider redirects back with a token.
    detectSessionInUrl: false,
  },
})
