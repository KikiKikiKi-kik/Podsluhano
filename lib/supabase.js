import { createClient } from '@supabase/supabase-js';

// убираем лишние пробелы и слэши в конце адреса
const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || '')
  .trim()
  .replace(/\/+$/, '')
  .replace(/\/(rest|auth)\/v1.*$/, '');

const key = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();

export const supabase = createClient(url, key);
