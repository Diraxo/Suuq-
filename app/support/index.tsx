import { useEffect, useState } from 'react';
import { View, ScrollView, Pressable, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Card } from '@/components/Card';
import { Badge } from '@/components/Badge';
import { AgentStack } from '@/components/support/AgentAvatar';
import { OnlineAgent, expireIdleChats, fetchOnlineAgents } from '@/lib/supportApi';
import { useTheme } from '@/theme/ThemeContext';
import { useRequireAuthScreen } from '@/hooks/useRequireAuthScreen';
import { useModerationStore } from '@/store/moderation';
import { appealKindFor, localizeNotice } from '@/lib/moderationClient';
import { formatRelativeTime } from '@/data/time';

export default function SupportCenter() {
  const { t, i18n } = useTranslation();
  const { colors, spacing, radius, shadow } = useTheme();
  const router = useRouter();
  const authed = useRequireAuthScreen();
  const { notices, cases, account, hasLoaded, error, load, markRead } = useModerationStore();

  const [agents, setAgents] = useState<OnlineAgent[] | undefined>(undefined);
  useEffect(() => {
    if (!authed) return;
    void expireIdleChats().then(() => load());
    let alive = true;
    const run = () => void fetchOnlineAgents().then((a) => alive && setAgents(a));
    run();
    const timer = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [authed]);

  if (!authed) return <Screen />;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: spacing.sm, marginBottom: spacing.md }}>
        <BackButton onPress={() => router.back()} />
        <Text variant="h2" style={{ marginLeft: spacing.sm, flex: 1 }}>
          {t('support.title')}
        </Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={false} onRefresh={() => load()} tintColor={colors.primary} />} contentContainerStyle={{ paddingBottom: spacing.xxl, gap: spacing.sm }}>
        {/* Live support hero: who is online right now, one clear way in. */}
        <View style={[{ backgroundColor: colors.primary, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.md }, shadow.md]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            {(agents?.length ?? 0) > 0 ? (
              <AgentStack agents={agents!} size={38} />
            ) : (
              <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name={agents === undefined ? 'headset' : 'moon-outline'} size={20} color={colors.primaryText} />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text variant="h3" color="inverse">
                {t('support.live.heroTitle')}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: (agents?.length ?? 0) > 0 ? '#4ADE80' : 'rgba(255,255,255,0.55)' }} />
                <Text variant="caption" color="inverse" numberOfLines={2} style={{ opacity: 0.92, flexShrink: 1 }}>
                  {agents === undefined ? ' ' : agents.length > 0 ? t('support.live.onlineNames', { names: agents.slice(0, 2).map((a) => a.name).join(', ') }) : t('support.live.away')}
                </Text>
              </View>
            </View>
          </View>
          {(() => {
            const liveOpen = cases.find((c) => c.live && (c.status === 'awaiting_staff' || c.status === 'awaiting_user'));
            return (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push((liveOpen ? `/support/${liveOpen.id}` : '/support/new') as never)}
                style={{ backgroundColor: colors.surface, borderRadius: radius.pill, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 8 }}
              >
                <Ionicons name="chatbubbles" size={18} color={colors.primary} />
                <Text variant="bodyMedium" color="brand" style={{ fontWeight: '700' }}>
                  {liveOpen ? t('support.live.continueChat') : (agents?.length ?? 0) > 0 ? t('support.live.chatNow') : t('support.live.leaveMessage')}
                </Text>
              </Pressable>
            );
          })()}
        </View>

        {account.status !== 'active' && (
          <Card style={{ borderWidth: 1, borderColor: colors.warning }}>
            <Text variant="bodyMedium">
              {account.status === 'banned' ? t('support.account.banned') : account.until ? t('support.account.suspendedUntil', { date: new Date(account.until).toLocaleString(i18n.language) }) : t('support.account.suspended')}
            </Text>
            <Text variant="caption" color="secondary" style={{ marginTop: 4 }}>
              {t('support.account.hint')}
            </Text>
            <Pressable onPress={() => router.push(`/support/new?appeal=${account.status === 'banned' ? 'ban' : 'suspension'}` as never)} accessibilityRole="button" style={{ marginTop: spacing.xs }}>
              <Text variant="caption" color="brand">
                {t('support.appealThisDecision')}
              </Text>
            </Pressable>
          </Card>
        )}

        {error && (
          <Pressable onPress={() => load()} accessibilityRole="button">
            <Text variant="caption" color="error">
              {t('support.loadFailed')} {t('support.retry')}
            </Text>
          </Pressable>
        )}

        <Text variant="bodyMedium" color="secondary" style={{ marginTop: spacing.sm }}>
          {t('support.noticesHeading')}
        </Text>
        {hasLoaded && notices.length === 0 ? (
          <Text variant="caption" color="secondary">
            {t('support.noNotices')}
          </Text>
        ) : (
          notices.map((n) => {
            const appealKind = n.appealable ? appealKindFor(n.kind) : null;
            const loc = localizeNotice(n, t);
            return (
              <Card key={n.id} style={n.readAt ? undefined : { borderWidth: 1, borderColor: colors.primary }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                  <Text variant="bodyMedium" style={{ flex: 1 }}>
                    {loc.title}
                  </Text>
                  {!n.readAt && <Badge label={t('support.newBadge')} tone="accent" />}
                </View>
                <Text variant="caption" color="secondary" style={{ marginTop: 4 }}>
                  {loc.body}
                </Text>
                <Text variant="tiny" color="muted" style={{ marginTop: 6 }}>
                  {t('support.thread.team')} · {formatRelativeTime(new Date(n.createdAt).getTime())}
                </Text>
                <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: spacing.xs }}>
                  {appealKind && (
                    <Pressable
                      onPress={() => router.push(`/support/new?appeal=${appealKind}${n.listingId ? `&listingId=${n.listingId}` : ''}&noticeId=${n.id}` as never)}
                      accessibilityRole="button"
                    >
                      <Text variant="caption" color="brand">
                        {t('support.appeal')}
                      </Text>
                    </Pressable>
                  )}
                  {!n.readAt && (
                    <Pressable onPress={() => markRead(n.id)} accessibilityRole="button">
                      <Text variant="caption" color="secondary">
                        {t('support.markRead')}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </Card>
            );
          })
        )}

        <Text variant="bodyMedium" color="secondary" style={{ marginTop: spacing.sm }}>
          {t('support.conversationsHeading')}
        </Text>
        {hasLoaded && cases.length === 0 ? (
          <Text variant="caption" color="secondary">
            {t('support.noConversationsHint')}
          </Text>
        ) : (
          cases.map((c) => (
            <Pressable key={c.id} onPress={() => router.push(`/support/${c.id}` as never)} accessibilityRole="button">
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                  <Text variant="bodyMedium" style={{ flex: 1 }} numberOfLines={1}>
                    {c.subject}
                  </Text>
                  <Badge label={t(`support.status.${c.status}`)} tone={c.status === 'awaiting_user' ? 'accent' : c.status === 'awaiting_staff' ? 'warning' : 'neutral'} />
                </View>
                <Text variant="tiny" color="muted" style={{ marginTop: 4 }}>
                  {formatRelativeTime(new Date(c.lastMessageAt).getTime())}
                </Text>
              </Card>
            </Pressable>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
