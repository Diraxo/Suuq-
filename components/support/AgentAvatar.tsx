import { View } from 'react-native';
import { UserAvatar } from '@/components/UserAvatar';
import { useTheme } from '@/theme/ThemeContext';

type Props = { name: string; uri?: string | null; size?: number; online?: boolean | null };

/** A support agent's face: their chosen photo or the first letter of their chosen name, plus a green "online" dot. */
export function AgentAvatar({ name, uri, size = 40, online = null }: Props) {
  const { colors } = useTheme();
  const dot = Math.max(10, Math.round(size * 0.28));
  return (
    <View style={{ width: size, height: size }}>
      <UserAvatar uri={uri} name={name} size={size} />
      {online !== null && (
        <View
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: dot,
            height: dot,
            borderRadius: dot / 2,
            backgroundColor: online ? colors.success : colors.textMuted,
            borderWidth: 2,
            borderColor: colors.background,
          }}
        />
      )}
    </View>
  );
}

/** Overlapping faces for "who is online" (max 3). */
export function AgentStack({ agents, size = 34 }: { agents: { id: string; name: string; avatarUrl: string | null }[]; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {agents.slice(0, 3).map((a, i) => (
        <View key={a.id} style={{ marginLeft: i === 0 ? 0 : -size * 0.3, borderRadius: size, borderWidth: 2, borderColor: colors.surface }}>
          <UserAvatar uri={a.avatarUrl} name={a.name} size={size} />
        </View>
      ))}
    </View>
  );
}
