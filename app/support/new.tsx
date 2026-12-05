import { useEffect, useState } from 'react';
import { View, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { idParam } from '@/lib/routeParams';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { AgentStack } from '@/components/support/AgentAvatar';
import { useTheme } from '@/theme/ThemeContext';
import { useRequireAuthScreen } from '@/hooks/useRequireAuthScreen';
import { CHAT_TOPICS, ChatTopic, OnlineAgent, expireIdleChats, fetchOnlineAgents, openAppeal, openCase, startChat } from '@/lib/supportApi';
import { useModerationStore } from '@/store/moderation';

export default function NewSupportCase() {
  const { t } = useTranslation();
  const { colors, spacing, radius, shadow } = useTheme();
  const router = useRouter();
  const authed = useRequireAuthScreen();
  const params = useLocalSearchParams<{ appeal?: string; listingId?: string; noticeId?: string }>();
  const appeal = params.appeal === 'listing' || params.appeal === 'suspension' || params.appeal === 'ban' ? params.appeal : null;
  const listingId = idParam(params.listingId) || null;
  const noticeId = idParam(params.noticeId) || null;
  const [topic, setTopic] = useState<ChatTopic | null>(listingId ? 'listing' : null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agents, setAgents] = useState<OnlineAgent[] | undefined>(undefined);

  // Who is online right now (the server's truth: an agent counts only while their admin page is open and awake).
  useEffect(() => {
    if (!authed || appeal) return;
    let alive = true;
    const run = () => void fetchOnlineAgents().then((a) => alive && setAgents(a));
    void expireIdleChats();
    run();
    const timer = setInterval(run, 30_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [authed, appeal]);

  if (!authed) return <Screen />;

  const max = appeal ? 2000 : 4000;
  const valid = body.trim().length >= (appeal ? 10 : 1) && body.length <= max && (appeal !== null || topic !== null);

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const result = appeal
      ? await openAppeal({ kind: appeal, listingId: appeal === 'listing' ? listingId : null, statement: body.trim() })
      : noticeId
        ? await openCase({ subject: t(`support.live.topics.${topic}`), body: body.trim(), listingId, noticeId })
        : await startChat({ topic: topic as ChatTopic, body: body.trim(), listingId });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    await useModerationStore.getState().load();
    router.replace(appeal ? ('/support' as never) : (`/support/${result.value}` as never));
  };

  const title = appeal === 'listing' ? t('support.new.appealListing') : appeal === 'suspension' ? t('support.new.appealSuspension') : appeal === 'ban' ? t('support.new.appealBan') : t('support.live.chatNow');
  const online = (agents?.length ?? 0) > 0;

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: spacing.sm, marginBottom: spacing.md }}>
          <BackButton onPress={() => router.back()} />
          <Text variant="h2" style={{ marginLeft: spacing.sm, flex: 1 }}>
            {title}
          </Text>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.xxl }}>
          {appeal ? (
            <Text variant="caption" color="secondary">
              {t('support.new.appealIntro')}
            </Text>
          ) : (
            <>
              <View style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md }, shadow.sm]}>
                {online ? (
                  <AgentStack agents={agents!} />
                ) : (
                  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.skeleton, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="moon-outline" size={20} color={colors.textSecondary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text variant="bodyMedium" style={{ fontWeight: '700' }}>
                    {agents === undefined ? t('support.live.heroTitle') : online ? t('support.live.online') : t('support.live.away')}
                  </Text>
                  <Text variant="caption" color="secondary">
                    {online ? t('support.live.onlineNames', { names: agents!.slice(0, 2).map((a) => a.name).join(', ') }) : t('support.live.awayHint')}
                  </Text>
                </View>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: online ? colors.success : colors.textMuted }} />
              </View>

              <Text variant="bodyMedium" style={{ fontWeight: '700' }}>
                {t('support.live.topicTitle')}
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                {CHAT_TOPICS.map((k) => {
                  const on = topic === k;
                  return (
                    <Pressable
                      key={k}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => setTopic(k)}
                      style={{ paddingHorizontal: spacing.md, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: on ? colors.primary : colors.surface, borderWidth: 1, borderColor: on ? colors.primary : colors.border }}
                    >
                      <Text variant="bodyMedium" color={on ? 'inverse' : 'primary'}>
                        {t(`support.live.topics.${k}`)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          )}
          <Input
            label={appeal ? t('support.new.yourAppeal') : undefined}
            value={body}
            onChangeText={setBody}
            placeholder={appeal ? undefined : t('support.live.startPlaceholder')}
            multiline
            numberOfLines={6}
            maxLength={max}
            textAlignVertical="top"
            style={{ minHeight: 130 }}
          />
          {appeal && (
            <Text variant="tiny" color="muted">
              {body.length}/{max} · {t('support.new.minChars')}
            </Text>
          )}
          {error && (
            <Text variant="caption" color="error" accessibilityRole="alert">
              {error}
            </Text>
          )}
          <Button label={appeal ? t('support.new.submitAppeal') : online ? t('support.live.startSend') : t('support.live.leaveSend')} onPress={submit} loading={busy} disabled={!valid} fullWidth />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}
