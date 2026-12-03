import { createClient } from '@supabase/supabase-js'

// 網址只要到 .supabase.co；設定時多貼了 /rest/v1/ 或結尾的 / 也自動去掉
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/(rest|auth)\/v1.*$/, '').replace(/\/+$/, '')
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)