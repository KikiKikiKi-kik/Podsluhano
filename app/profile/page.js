'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { useUser } from '../../lib/useUser';

export default function ProfilePage() {
  const { loading, session, profile, reload } = useUser();
  const [form, setForm] = useState({ first_name: '', last_name: '', class_name: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  useEffect(() => {
    if (profile) {
      setForm({
        first_name: profile.first_name || '',
        last_name: profile.last_name || '',
        class_name: profile.class_name || '',
      });
    }
  }, [profile]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function save(e) {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) {
      return setMsg({ type: 'err', text: 'Имя и фамилия обязательны.' });
    }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase
      .from('profiles')
      .update({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        class_name: form.class_name.trim() || null,
      })
      .eq('id', session.user.id);
    setBusy(false);
    if (error) return setMsg({ type: 'err', text: 'Не удалось сохранить.' });
    setMsg({ type: 'ok', text: 'Сохранено!' });
    reload();
  }

  if (loading) return <div className="empty">Загрузка…</div>;
  if (!session)
    return (
      <div className="card">
        <Link href="/login">Войди</Link>, чтобы открыть профиль.
      </div>
    );

  return (
    <div className="card">
      <h2>Профиль</h2>
      <p className="hint">{session.user.email}</p>
      <form onSubmit={save}>
        <label>Имя</label>
        <input value={form.first_name} onChange={set('first_name')} maxLength={50} required />
        <label>Фамилия</label>
        <input value={form.last_name} onChange={set('last_name')} maxLength={50} required />
        <label>Класс</label>
        <input value={form.class_name} onChange={set('class_name')} maxLength={10} />
        <p className="hint">
          Имя и фамилия нужны, чтобы админ мог подписать твой пост (если ты не написал «анонимно»).
        </p>
        <div className="row">
          <button disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить'}</button>
        </div>
        {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
      </form>
    </div>
  );
}
