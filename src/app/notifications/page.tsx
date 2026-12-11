'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Actor = { id: string; username: string; display_name: string | null };
type Item = {
  id: number;
  notification_type: string;
  created_at: string;
  read_at: string | null;
  actor_id: string | null;
};

const actions: Record<string, string> = {
  follow: 'followed you',
  like: 'liked your Chirp',
  reply: 'replied to your Chirp',
  rechirp: 'Rechirped you',
  quote: 'quoted your Chirp',
  mention: 'mentioned you',
};

export default function NotificationsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [actors, setActors] = useState<Record<string, Actor>>({});
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let active = true;

    async function load() {
      const { data, error } = await supabase.from('notifications')
        .select('id, notification_type, created_at, read_at, actor_id')
        .order('created_at', { ascending: false }).limit(50);
      if (!active) return;
      if (error) {
        setStatus('error');
        return;
      }

      const notifications: Item[] = data ?? [];
      const actorIds = [...new Set(notifications.flatMap(({ actor_id }) => actor_id ? [actor_id] : []))];
      if (actorIds.length) {
        const { data: profiles } = await supabase.from('profiles')
          .select('id, username, display_name').in('id', actorIds);
        if (!active) return;
        setActors(Object.fromEntries((profiles ?? []).map((profile: Actor) => [profile.id, profile])));
      }
      setItems(notifications);
      setStatus('ready');
    }

    void load();
    return () => { active = false; };
  }, []);

  async function markRead(item: Item) {
    if (item.read_at) return;
    const readAt = new Date().toISOString();
    const { error } = await supabase.from('notifications').update({ read_at: readAt }).eq('id', item.id);
    if (!error) setItems(current => current.map(row => row.id === item.id ? { ...row, read_at: readAt } : row));
  }

  return (
    <main style={{ maxWidth: 760, margin: '0 auto', padding: 24 }}>
      <a href="/" className="brand">Chirp<span>x</span></a>
      <h1>Notifications</h1>
      <section className="card" aria-label="Recent notifications" style={{ marginTop: 20 }}>
        {status === 'loading' && <p className="muted" role="status">Loading notifications…</p>}
        {status === 'error' && <p role="alert">Couldn’t load notifications. Refresh to try again.</p>}
        {status === 'ready' && items.length === 0 && <p className="muted">No notifications yet.</p>}
        {items.map(item => {
          const actor = item.actor_id ? actors[item.actor_id] : undefined;
          const name = actor?.display_name || actor?.username || 'Someone';
          const action = actions[item.notification_type];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => void markRead(item)}
              style={{
                display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '6px 16px',
                width: '100%', padding: '14px 16px', textAlign: 'left',
                background: item.read_at ? 'transparent' : 'var(--panel2)',
                color: 'inherit', border: 0, borderBottom: '1px solid var(--line)',
                cursor: 'pointer',
              }}
            >
              <strong style={{ flex: '1 1 220px', overflowWrap: 'anywhere' }}>
                {action ? `${name} ${action}` : 'New activity'}
              </strong>
              <time className="muted" dateTime={item.created_at}>
                {new Date(item.created_at).toLocaleString()}
              </time>
            </button>
          );
        })}
      </section>
    </main>
  );
}
