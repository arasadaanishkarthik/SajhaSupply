import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = (
  import.meta.env.VITE_SUPABASE_URL || 'https://dwpgjcivgetyhumnsvjk.supabase.co'
).replace(/\/$/, '');

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  'sb_publishable_klpYo5GLsCyquaDHRGihKQ_LydmlkNb';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: 'pkce',
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
});

export function getAuthRedirectUrl(hashPath = '') {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (!hashPath) return base;
  const normalized = hashPath.startsWith('#') ? hashPath : `#${hashPath.startsWith('/') ? '' : '/'}${hashPath}`;
  return `${base}${normalized}`;
}
