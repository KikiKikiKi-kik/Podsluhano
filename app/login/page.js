'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';

// ник -> служебный адрес (настоящая почта не нужна)
const toEmail = (nick) => `${nick.trim().toLowerCase()}@podslushka.app`;
const NICK_RE = /^[a-z0-9_]{3,20}$/i;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    class_name: '',
    nickname: '',
    password: '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setMsg(null);

    if (!NICK_RE.test(form.nickname.trim())) {
      return setMsg({
        type: 'err',
        text: 'Ник: 3–20 символов, только английские буквы, цифры и _',
      });
    }

    setBusy(true);

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: toEmail(form.nickname),
        password: form.password,
      });
      setBusy(false);
      if (error) return setMsg({ type: 'err', text: 'Неверный ник или пароль.' });
      router.push('/');
      return;
    }

    if (!form.first_name.trim() || !form.last_name.trim() || !form.class_name.trim()) {
      setBusy(false);
      return setMsg({ type: 'err', text: 'Укажи имя, фамилию и класс.' });
    }

    const { data, error } = await supabase.auth.signUp({
      email: toEmail(form.nickname),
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

    if (error) {
      const taken = /already|registered/i.test(error.message);
      return setMsg({
        type: 'err',
        text: taken ? 'Такой ник уже занят.' : error.message,
      });
    }
    if (!data.session) {
      return setMsg({
        type: 'err',
        text: 'В Supabase включено подтверждение почты. Выключи Confirm email.',
      });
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
            <input value={form.class_name} onChange={set('class_name')} maxLength={10} required />
          </>
        )}
        <label>Ник (английские буквы, цифры, _)</label>
        <input
          value={form.nickname}
          onChange={set('nickname')}
          maxLength={20}
          autoCapitalize="none"
          autoCorrect="off"
          required
        />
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
