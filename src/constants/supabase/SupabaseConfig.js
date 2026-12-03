/**
 * Kept apart from the client so Vite's config process can read these without loading the SDK.
 * The publishable key is public by design; row-level security decides what a request may read.
 */
export const SUPABASE_URL = 'https://gujgtjqqurildqurpffh.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_qn4ZWB2n95HGMJm0L58I0w_ClE_Qu4M'
