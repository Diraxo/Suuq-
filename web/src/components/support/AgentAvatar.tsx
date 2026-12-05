'use client';

import { UserAvatar } from '@/components/UserAvatar';

/** A support agent's face: their chosen photo or the first letter of their chosen name, plus a green "online" dot. */
export function AgentAvatar({ name, url, size = 40, online = null }: { name: string; url?: string | null; size?: number; online?: boolean | null }) {
  const dot = Math.max(10, Math.round(size * 0.28));
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      <UserAvatar url={url} name={name} size={size} />
      {online !== null && (
        <span
          className={`absolute -bottom-px -right-px rounded-full border-2 border-background ${online ? 'bg-success' : 'bg-textMuted'}`}
          style={{ width: dot, height: dot }}
          aria-hidden="true"
        />
      )}
    </span>
  );
}

/** Overlapping faces for "who is online" (max 3). */
export function AgentStack({ agents, size = 36 }: { agents: { id: string; name: string; avatarUrl: string | null }[]; size?: number }) {
  return (
    <span className="flex">
      {agents.slice(0, 3).map((a, i) => (
        <span key={a.id} className="rounded-full ring-2 ring-surface" style={{ marginLeft: i === 0 ? 0 : -size * 0.3 }}>
          <UserAvatar url={a.avatarUrl} name={a.name} size={size} />
        </span>
      ))}
    </span>
  );
}

/** Three bouncing dots, shown in a bubble while the other side is typing. */
export function TypingDots() {
  return (
    <span className="flex items-center gap-1 px-1 py-2" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className="h-1.5 w-1.5 rounded-full bg-textMuted motion-safe:animate-bounce" style={{ animationDelay: `${i * 140}ms`, animationDuration: '900ms' }} />
      ))}
    </span>
  );
}
