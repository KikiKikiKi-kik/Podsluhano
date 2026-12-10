'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    class_name: '',
    email: '',
    password: '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      });
      setBusy(false);
      if (error) return setMsg({ type: 'err', text: 'Неверная почта или пароль.' });
      router.push('/');
      return;
    }

    if (!form.first_name.trim() || !form.last_name.trim()) {
      setBusy(false);
      return setMsg({ type: 'err', text: 'Укажи имя и фамилию.' });
    }

    const { data, error } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: {
        data: {
          first_name: form.first_name.trim(),
          last_name: form.last_name.trim(),
          class_name: form.class_name.trim(),
        },
      },
    });
    setBusy(false);

    if (error) return setMsg({ type: 'err', text: error.message });
    if (!data.session) {
      return setMsg({ type: 'ok', text: 'Готово! Подтверди почту по ссылке из письма и войди.' });
    }
    router.push('/');
  }

  return (
    <div className="card">
      <h2>{mode === 'login' ? 'Вход' : 'Регистрация'}</h2>

      <form onSubmit={submit}>
        {mode === 'register' && (
          <>
            <label>Имя</label>
            <input value={form.first_name} onChange={set('first_name')} maxLength={50} required />
            <label>Фамилия</label>
            <input value={form.last_name} onChange={set('last_name')} maxLength={50} required />
            <label>Класс (например, 7А)</label>
            <input value={form.class_name} onChange={set('class_name')} maxLength={10} />
          </>
        )}
        <label>Почта</label>
        <input type="email" value={form.email} onChange={set('email')} required />
        <label>Пароль (минимум 6 символов)</label>
        <input
          type="password"
          value={form.password}
          onChange={set('password')}
          minLength={6}
          required
        />

        <div className="row">
          <button disabled={busy}>
            {busy ? 'Подожди…' : mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
          </button>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setMsg(null);
            }}
          >
            {mode === 'login' ? 'Создать аккаунт' : 'Уже есть аккаунт'}
          </button>
        </div>
        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
      </form>
    </div>
  );
}
