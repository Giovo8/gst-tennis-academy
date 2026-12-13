'use client';

import { useEffect, useState } from 'react';
import { ROLE_LABELS } from '@/lib/roles';
import { supabase } from '@/lib/supabase/client';
import {
  Users,
  Loader2,
  Search,
  Ticket,
  Plus,
  X,
  SlidersHorizontal,
  ArrowUpDown,
} from 'lucide-react';
import Link from 'next/link';
import UserListRow from '@/components/users/UserListRow';

type Profile = {
  id: string;
  full_name: string | null;
  email: string;
  role: 'admin' | 'gestore' | 'maestro' | 'atleta';
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
};

type UsersPageProps = {
  basePath?: string;
};

export default function UsersPage({ basePath = '/dashboard/admin' }: UsersPageProps) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'email' | null>(null);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [filterRole, setFilterRole] = useState<'all' | 'admin' | 'gestore' | 'maestro' | 'atleta'>(
    'all',
  );
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  useEffect(() => {
    loadUsers();
  }, []);

  async function loadUsers() {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, role, phone, avatar_url, created_at')
        .order('created_at', { ascending: false });

      if (!error && data) {
        setUsers(data);
      }
    } catch (error) {
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  }

  const roleOrder = { admin: 0, gestore: 1, maestro: 2, atleta: 3 };

  const normalizedSearch = search.trim().toLowerCase();
  const searchDigits = normalizedSearch.replace(/\D/g, '');
  const filteredUsers = users
    .filter((user) => {
      const matchesSearch =
        !normalizedSearch ||
        user.full_name?.toLowerCase().includes(normalizedSearch) ||
        user.email.toLowerCase().includes(normalizedSearch) ||
        (searchDigits.length >= 3 && !!user.phone?.replace(/\D/g, '').includes(searchDigits));
      const matchesRole = filterRole === 'all' || user.role === filterRole;
      return matchesSearch && matchesRole;
    })
    .sort((a, b) => {
      if (sortBy) {
        let comparison = 0;
        if (sortBy === 'name') {
          const nameA = a.full_name?.toLowerCase() || '';
          const nameB = b.full_name?.toLowerCase() || '';
          comparison = nameA.localeCompare(nameB);
        } else if (sortBy === 'role') {
          comparison = roleOrder[a.role] - roleOrder[b.role];
        } else if (sortBy === 'email') {
          comparison = a.email.toLowerCase().localeCompare(b.email.toLowerCase());
        }
        return sortOrder === 'asc' ? comparison : -comparison;
      }
      // default: alphabetical by full_name
      const nameA = a.full_name?.toLowerCase() || a.email.toLowerCase();
      const nameB = b.full_name?.toLowerCase() || b.email.toLowerCase();
      return nameA.localeCompare(nameB, 'it');
    });

  const hasActiveFilters = filterRole !== 'all';

  const renderSearchWithFilter = () => (
    <div className="flex flex-col gap-3 w-full">
      <div className="flex items-center gap-2 w-full">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-secondary/40" />
          <input
            type="text"
            placeholder="Cerca per nome, email, telefono..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 w-full pl-10 pr-4 rounded-lg bg-white border border-black/10 text-secondary placeholder-secondary/40 focus:outline-none focus:ring-0 focus:border-black/10"
          />
        </div>
        <button
          type="button"
          onClick={() => setIsFilterPanelOpen((prev) => !prev)}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors ${
            hasActiveFilters || isFilterPanelOpen
              ? 'border-secondary bg-secondary text-white hover:opacity-90'
              : 'border-black/10 bg-white text-secondary hover:bg-gray-50'
          }`}
          aria-label="Mostra o nascondi filtri"
          title="Filtri"
        >
          <SlidersHorizontal className="h-5 w-5" />
        </button>
      </div>

      {isFilterPanelOpen && (
        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={() => {
              if (sortBy !== 'name') {
                setSortBy('name');
                setSortOrder('asc');
                return;
              }
              setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
            }}
            className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors ${
              sortBy === 'name'
                ? 'border-[#023047] bg-[#023047] text-white hover:opacity-90'
                : 'border-black/10 bg-white text-secondary hover:bg-gray-50'
            }`}
            aria-label="Inverti ordinamento"
            title="Inverti ordinamento"
          >
            <ArrowUpDown className="h-4 w-4" />
          </button>

          <div className="flex flex-1 items-center gap-2">
            {[
              { value: 'all', label: 'Tutti' },
              { value: 'admin', label: ROLE_LABELS.admin },
              { value: 'gestore', label: ROLE_LABELS.gestore },
              { value: 'maestro', label: ROLE_LABELS.maestro },
              { value: 'atleta', label: ROLE_LABELS.atleta },
            ].map((option) => {
              const isSelected = filterRole === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFilterRole(option.value as typeof filterRole)}
                  className={`h-11 flex-1 rounded-lg border px-2 text-sm font-semibold transition-colors ${
                    isSelected
                      ? 'border-secondary bg-secondary text-white'
                      : 'border-black/10 bg-white text-secondary hover:bg-gray-50'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilterRole('all');
              setSortBy(null);
              setSortOrder('asc');
            }}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-[#023047] bg-[#023047] text-white hover:opacity-90 transition-colors"
            aria-label="Reset filtri"
            title="Reset filtri"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6 pt-3">
      {/* Header actions */}
      <div className="w-full flex items-center gap-2">
        <Link
          href={`${basePath}/users/new`}
          className="flex-1 px-4 py-3 text-sm font-semibold text-white bg-secondary rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          <Plus className="h-4 w-4" />
          <span>Crea Utente</span>
        </Link>
        <Link
          href="/dashboard/admin/invite-codes"
          title="Codici Invito"
          className="flex-1 px-4 py-3 text-sm font-semibold text-white bg-[#023047] rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2"
        >
          <Ticket className="h-4 w-4" />
          <span>Codici Invito</span>
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3">{renderSearchWithFilter()}</div>

      {/* Users List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="w-10 h-10 animate-spin text-secondary" />
          <p className="mt-4 text-secondary/60">Caricamento utenti...</p>
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-20 rounded-lg bg-white">
          <Users className="w-16 h-16 mx-auto text-secondary/20 mb-4" />
          <h3 className="text-xl font-semibold text-secondary mb-2">Nessun utente trovato</h3>
          <p className="text-secondary/60">Prova a modificare i filtri di ricerca</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredUsers.map((user) => (
            <UserListRow key={user.id} href={`${basePath}/users/${user.id}`} user={user} />
          ))}
        </div>
      )}
    </div>
  );
}
