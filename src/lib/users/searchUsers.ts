import { supabase } from '@/lib/supabase/client';
import type { UserRole } from '@/lib/roles';

export type UserSearchResult = {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  role: UserRole;
  avatar_url: string | null;
};

/** Caratteri minimi prima di interrogare il database. */
export const USER_SEARCH_MIN_LENGTH = 2;

/**
 * Filtro PostgREST (`.or()`) per cercare un profilo per nome, email, telefono o
 * codice fiscale. Toglie i caratteri riservati della sintassi PostgREST e i jolly
 * di `ilike`; il telefono è salvato senza spazi ("+393471234567"), quindi si
 * cerca anche la sola sequenza di cifre. `null` se il termine è troppo corto.
 */
export function buildUserSearchFilter(term: string): string | null {
  const clean = term
    .replace(/[,()"'\\*%:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (clean.length < USER_SEARCH_MIN_LENGTH) return null;

  const conditions = [
    `full_name.ilike.*${clean}*`,
    `email.ilike.*${clean}*`,
    `metadata->>fiscal_code.ilike.*${clean}*`,
  ];
  const digits = clean.replace(/\D/g, '');
  const looksLikePhone = /^[+\d\s./-]+$/.test(clean);
  if (looksLikePhone && digits.length >= 3) conditions.push(`phone.ilike.*${digits}*`);
  else conditions.push(`phone.ilike.*${clean}*`);

  return conditions.join(',');
}

/** Profili che corrispondono al termine, in ordine alfabetico (lettura con RLS staff). */
export async function searchUsers(term: string, limit = 10): Promise<UserSearchResult[]> {
  const filter = buildUserSearchFilter(term);
  if (!filter) return [];

  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, avatar_url')
    .or(filter)
    .order('full_name', { ascending: true })
    .limit(limit);

  if (error) throw error;
  return (data ?? []) as UserSearchResult[];
}
