import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

const resolvedUrl = supabaseUrl?.startsWith('http') ? supabaseUrl : 'https://placeholder.supabase.co'
const resolvedKey = supabaseAnonKey && supabaseAnonKey.length > 10 ? supabaseAnonKey : 'placeholder-key-not-configured'

if (resolvedUrl === 'https://placeholder.supabase.co') {
  console.warn('⚠️  NEXT_PUBLIC_SUPABASE_URL is not set. Add it to .env.local to enable auth.')
}

export const supabase = createClient(resolvedUrl, resolvedKey)
