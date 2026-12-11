'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../lib/supabase';
import { useUser, formatDate } from '../lib/useUser';

export default function Home() {
  const { loading, session, profile } = useUser();
  const [posts, setPosts] = useState(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    supabase
      .from('posts')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => setPosts(data || []));
  }, []);

  async function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setSending(true);
    setMsg(null);
    const { error } = await supabase
      .from('submissions')
      .insert({ user_id: session.user.id, content: text.trim() });
    setSending(false);
    if (error) {
      setMsg({ type: 'err', text: 'Не получилось отправить. Возможно, тебя заблокировали.' });
    } else {
      setText('');
      setMsg({ type: 'ok', text: 'Отправлено! Админ скоро посмотрит.' });
    }
  }

  const noName = profile && (!profile.first_name || !profile.last_name);

  return (
    <>
      <div className="card">
        <h3>Написать админу</h3>

        {loading ? (
          <p className="hint">Загрузка…</p>
        ) : !session ? (
          <p>
            Чтобы отправить сообщение, <Link href="/login">войди или зарегистрируйся</Link>.
          </p>
        ) : profile?.is_banned ? (
          <p className="msg err">Ты заблокирован и не можешь отправлять сообщения.</p>
        ) : noName ? (
          <p>
            Сначала укажи имя и фамилию в <Link href="/profile">профиле</Link>.
          </p>
        ) : (
          <form onSubmit={send}>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={1000}
              placeholder="Например: нравится Богдан с 7А анонимно"
            />
            <p className="hint">
              Если в конце напишешь «анонимно» — пост выйдет без имени. Иначе админ подпишет его
              твоим именем и фамилией.
            </p>
            <div className="row">
              <button disabled={sending || !text.trim()}>
                {sending ? 'Отправляю…' : 'Отправить'}
              </button>
            </div>
            {msg && <div className={`msg ${msg.type}`}>{msg.text}</div>}
          </form>
        )}
      </div>

      {posts === null && <div className="empty">Загрузка…</div>}
      {posts && posts.length === 0 && <div className="empty">Пока нет ни одного поста.</div>}

      {posts?.map((p) => (
        <article
          className="card"
          key={p.id}
          style={p.is_pinned ? { borderColor: 'var(--accent)', borderWidth: 2 } : undefined}
        >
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
        </article>
      ))}
    </>
  );
}
