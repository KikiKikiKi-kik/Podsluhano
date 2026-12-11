'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { useUser, formatDate } from '../../lib/useUser';

// Если сообщение заканчивается словом «анонимно» — пост анонимный
const ANON_RE = /[\s,.!-]*анонимно[\s.!]*$/i;

export default function AdminPage() {
  const { loading, session, profile } = useUser();
  const [tab, setTab] = useState('new');

  if (loading) return <div className="empty">Загрузка…</div>;
  if (!session)
    return (
      <div className="card">
        <Link href="/login">Войди</Link>, чтобы открыть админку.
      </div>
    );
  if (!profile?.is_admin) return <div className="card">Нет доступа.</div>;

  const tabs = [
    ['new', 'Заявки'],
    ['create', 'Новый пост'],
    ['posts', 'Посты'],
    ['users', 'Люди'],
  ];

  return (
    <>
      <div className="tabs">
        {tabs.map(([key, label]) => (
          <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'new' && <Submissions />}
      {tab === 'create' && <CreatePost />}
      {tab === 'posts' && <PostsList />}
      {tab === 'users' && <Users />}
    </>
  );
}

/* ---------- Заявки ---------- */

function Submissions() {
  const [items, setItems] = useState(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('submissions')
      .select('*, profiles(first_name, last_name, class_name, is_banned)')
      .eq('status', 'new')
      .order('created_at', { ascending: true });
    setItems(data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (items === null) return <div className="empty">Загрузка…</div>;
  if (items.length === 0) return <div className="empty">Новых заявок нет 🎉</div>;

  return items.map((s) => <SubmissionCard key={s.id} s={s} onDone={load} />);
}

function SubmissionCard({ s, onDone }) {
  const sender = s.profiles
    ? `${s.profiles.first_name} ${s.profiles.last_name}`.trim()
    : 'неизвестно';
  const [content, setContent] = useState(s.content.replace(ANON_RE, '').trim());
  const [anon, setAnon] = useState(ANON_RE.test(s.content));
  const [author, setAuthor] = useState(sender);
  const [busy, setBusy] = useState(false);

  async function publish() {
    setBusy(true);
    const { error } = await supabase.from('posts').insert({
      content: content.trim(),
      author_name: anon ? null : author.trim() || null,
    });
    if (error) {
      setBusy(false);
      return alert(error.message);
    }
    await supabase.from('submissions').update({ status: 'published' }).eq('id', s.id);
    onDone();
  }

  async function reject() {
    setBusy(true);
    await supabase.from('submissions').update({ status: 'rejected' }).eq('id', s.id);
    onDone();
  }

  async function ban() {
    if (!confirm(`Забанить ${sender}?`)) return;
    setBusy(true);
    const { error } = await supabase.rpc('set_ban', { target: s.user_id, banned: true });
    if (error) {
      setBusy(false);
      return alert(error.message);
    }
    await supabase.from('submissions').update({ status: 'rejected' }).eq('id', s.id);
    onDone();
  }

  return (
    <div className="card">
      <div className="post-meta" style={{ marginTop: 0, marginBottom: 10 }}>
        <span>
          От: <b>{sender}</b>
          {s.profiles?.class_name ? `, ${s.profiles.class_name}` : ''}{' '}
          {s.profiles?.is_banned && <span className="badge ban">забанен</span>}
        </span>
        <span>{formatDate(s.created_at)}</span>
      </div>

      <label>Текст поста</label>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} />

      <label className="check">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
        Анонимно
        {ANON_RE.test(s.content) && (
          <span className="badge anon" style={{ marginLeft: 8 }}>
            в тексте было «анонимно»
          </span>
        )}
      </label>

      {!anon && (
        <>
          <label>Подпись (имя и фамилия)</label>
          <input value={author} onChange={(e) => setAuthor(e.target.value)} />
        </>
      )}

      <div className="row">
        <button onClick={publish} disabled={busy || !content.trim()}>
          Опубликовать
        </button>
        <button className="secondary" onClick={reject} disabled={busy}>
          Отклонить
        </button>
        <button className="danger" onClick={ban} disabled={busy}>
          Забанить
        </button>
      </div>
    </div>
  );
}

/* ---------- Новый пост ---------- */

function CreatePost() {
  const [content, setContent] = useState('');
  const [anon, setAnon] = useState(true);
  const [author, setAuthor] = useState('');
  const [msg, setMsg] = useState(null);

  async function create(e) {
    e.preventDefault();
    const { error } = await supabase.from('posts').insert({
      content: content.trim(),
      author_name: anon ? null : author.trim() || null,
    });
    if (error) return setMsg({ type: 'err', text: error.message });
    setContent('');
    setAuthor('');
    setMsg({ type: 'ok', text: 'Опубликовано!' });
  }

  return (
    <form className="card" onSubmit={create}>
      <h3>Новый пост</h3>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} required />
      <label className="check">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />
        Анонимно
      </label>
      {!anon && (
        <>
          <label>Подпись</label>
          <input value={author} onChange={(e) => setAuthor(e.target.value)} />
        </>
      )}
      <div className="row">
        <button disabled={!content.trim()}>Опубликовать</button>
      </div>
      {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
    </form>
  );
}

/* ---------- Опубликованные посты ---------- */

function PostsList() {
  const [posts, setPosts] = useState(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100);
    setPosts(data || []);
  }, []);

  async function togglePin(p) {
    const { error } = await supabase.rpc('set_pinned', { post_id: p.id, pin: !p.is_pinned });
    if (error) alert(error.message);
    load();
  }

  useEffect(() => {
    load();
  }, [load]);

  async function remove(id) {
    if (!confirm('Удалить пост?')) return;
    await supabase.from('posts').delete().eq('id', id);
    load();
  }

  if (posts === null) return <div className="empty">Загрузка…</div>;
  if (posts.length === 0) return <div className="empty">Постов пока нет.</div>;

  return posts.map((p) => (
    <div className="card" key={p.id}>
      {p.is_pinned && (
        <div className="badge" style={{ marginBottom: 8 }}>
          📌 Закреплено
        </div>
      )}
      <div className="post-text">{p.content}</div>
      <div className="post-meta">
        <span className="post-author">{p.author_name || 'Аноним'}</span>
        <span>{formatDate(p.created_at)}</span>
      </div>
      <div className="row">
        <button className="secondary" onClick={() => togglePin(p)}>
          {p.is_pinned ? 'Открепить' : 'Закрепить'}
        </button>
        <button className="danger" onClick={() => remove(p.id)}>
          Удалить
        </button>
      </div>
    </div>
  ));
}

/* ---------- Люди (бан / разбан) ---------- */

function Users() {
  const [users, setUsers] = useState(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });
    setUsers(data || []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(u) {
    const { error } = await supabase.rpc('set_ban', { target: u.id, banned: !u.is_banned });
    if (error) alert(error.message);
    load();
  }

  if (users === null) return <div className="empty">Загрузка…</div>;

  return users.map((u) => (
    <div className="card" key={u.id}>
      <div className="post-meta" style={{ marginTop: 0 }}>
        <span>
          <b>
            {u.first_name} {u.last_name}
          </b>
          {u.class_name ? `, ${u.class_name}` : ''}{' '}
          {u.is_admin && <span className="badge">админ</span>}{' '}
          {u.is_banned && <span className="badge ban">забанен</span>}
        </span>
        {!u.is_admin && (
          <button className={u.is_banned ? 'secondary' : 'danger'} onClick={() => toggle(u)}>
            {u.is_banned ? 'Разбанить' : 'Забанить'}
          </button>
        )}
      </div>
    </div>
  ));
}
