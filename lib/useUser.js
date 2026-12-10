'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export function useUser() {
  const [state, setState] = useState({ loading: true, session: null, profile: null });

  const load = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    let profile = null;
    if (session) {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .maybeSingle();
      profile = data;
    }
    setState({ loading: false, session, profile });
  }, []);

  useEffect(() => {
    load();
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      // откладываем, чтобы не вызывать supabase прямо внутри колбэка
      setTimeout(load, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  return { ...state, reload: load };
}

export function formatDate(iso) {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
}
