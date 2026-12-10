'use client';

import Link from 'next/link';
import { supabase } from '../lib/supabase';
import { useUser } from '../lib/useUser';

export default function Header() {
  const { session, profile } = useUser();

  return (
    <header className="header">
      <div className="container header-in">
        <Link href="/" className="logo">
          📢 Подслушано
          <small>Гимназия №1 · Новоалександровск</small>
        </Link>
        <nav>
          {profile?.is_admin && <Link href="/admin">Админка</Link>}
          {session ? (
            <>
              <Link href="/profile">Профиль</Link>
              <button className="link" onClick={() => supabase.auth.signOut()}>
                Выйти
              </button>
            </>
          ) : (
            <Link href="/login">Войти</Link>
          )}
        </nav>
      </div>
    </header>
  );
}
