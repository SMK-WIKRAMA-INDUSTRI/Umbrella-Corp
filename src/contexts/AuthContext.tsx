import React, { createContext, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

export interface AuthProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  phone: string | null;
  nik: string | null;
  role: string | null;
  created_at: string | null;
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: AuthProfile | null;
  loading: boolean;
  isConfigured: boolean;
  isAdmin: boolean;
  signIn: (username: string, password: string) => Promise<{ error: string | null }>;
  signUp: (payload: {
    username: string;
    password: string;
  }) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchProfile = async (_userId: string) => {
    if (!isSupabaseConfigured) {
      setProfile(null);
      return;
    }
    const { data: authData } = await supabase.auth.getUser();
    const authUser = authData?.user ?? null;
    const username =
      (authUser?.user_metadata?.username as string | undefined) ||
      authUser?.email?.split('@')[0] ||
      null;
    if (!username) {
      setProfile(null);
      return;
    }
    const { data, error } = await supabase
      .from('users')
      .select('id, username, created_at, role')
      .eq('username', username)
      .maybeSingle();
    if (!error && data) {
      setProfile({
        id: String(data.id),
        username: data.username ?? username,
        full_name: null,
        phone: null,
        nik: null,
        role: (data as any).role ?? 'user',
        created_at: data.created_at ?? null,
      });
    } else {
      setProfile({
        id: authUser?.id ?? _userId,
        username,
        full_name: null,
        phone: null,
        nik: null,
        role: (authUser?.user_metadata?.role as string | undefined) ?? 'user',
        created_at: authUser?.created_at ?? null,
      });
    }
  };

  const refreshProfile = async () => {
    if (user?.id) await fetchProfile(user.id);
  };

  useEffect(() => {
    let mounted = true;

    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user?.id) {
        void fetchProfile(data.session.user.id);
      }
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (newSession?.user?.id) {
        void fetchProfile(newSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const toEmail = (username: string) => `${username.trim().toLowerCase()}@umbrella.app`;

  const signIn = async (username: string, password: string) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase belum dikonfigurasi. Lengkapi .env lalu restart server.' };
    }
    const cleanUsername = username.trim().toLowerCase();
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: toEmail(cleanUsername),
        password,
      });
      if (error) return { error: error.message };
      return { error: null };
    } catch (e: any) {
      return { error: e?.message || 'Gagal menghubungi server Supabase.' };
    }
  };

  const signUp = async (payload: { username: string; password: string }) => {
    if (!isSupabaseConfigured) {
      return { error: 'Supabase belum dikonfigurasi. Lengkapi .env lalu restart server.' };
    }
    const username = payload.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return { error: 'Username harus 3-20 karakter, hanya huruf/angka/underscore.' };
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: toEmail(username),
        password: payload.password,
        options: {
          data: {
            username,
          },
        },
      });
      if (error) return { error: error.message };

      if (data.user?.id) {
        const { error: insertError } = await supabase.from('users').insert({
          username,
          password: payload.password,
          role: 'user',
          created_at: new Date().toISOString(),
        });
        if (insertError) {
          return {
            error: `Akun dibuat, tetapi gagal menyimpan ke tabel users: ${insertError.message}`,
          };
        }
      }
      return { error: null };
    } catch (e: any) {
      return { error: e?.message || 'Gagal menghubungi server Supabase.' };
    }
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const isAdmin = profile?.role === 'admin';

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        loading,
        isConfigured: isSupabaseConfigured,
        isAdmin,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
