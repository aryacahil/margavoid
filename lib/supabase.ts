import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export type Member = {
  id: string
  nama: string
  umur: number
  no_wa: string
  ss_tiktok_url: string
  foto_muka_url: string
  created_at: string
  status: 'pending' | 'approved' | 'rejected'
}
