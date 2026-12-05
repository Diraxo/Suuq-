import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, FlatList, Pressable, KeyboardAvoidingView, Platform, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { idParam } from '@/lib/routeParams';
import { useTranslation } from 'react-i18next';
import { BackButton } from '@/components/BackButton';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Input } from '@/components/Input';
import { Button } from '@/components/Button';
import { Skeleton } from '@/components/Skeleton';
import { AgentAvatar } from '@/components/support/AgentAvatar';
import { TypingDots } from '@/components/support/TypingDots';
import { useTheme } from '@/theme/ThemeContext';
import { useRequireAuthScreen } from '@/hooks/useRequireAuthScreen';
import { CaseThread, expireIdleChats, fetchCaseThread, fetchMyRating, rateCase, replyToCase, withdrawAppeal } from '@/lib/supportApi';
import { useCaseAgents, useSupportTyping } from '@/lib/useSupportLive';
import { useModerationStore } from '@/store/moderation';
import { canReply, localizeSupportSystem, SupportMessage } from '@/lib/moderationClient';
import { formatRelativeTime } from '@/data/time';

// A render error in this route shows a friendly retry screen instead of closing the app.
export { ErrorFallback as ErrorBoundary } from '@/components/ErrorFallback';

export default function SupportThread() {
  const { t } = useTranslation();
  const { colors, spacing, radius, shadow } = useTheme();
  const router = useRouter();
  const authed = useRequireAuthScreen();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = idParam(rawId);
  const nonce = useModerationStore((s) => s.messageNonce);
  const [thread, setThread] = useState<CaseThread | null | undefined>(undefined);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rating, setRating] = useState<{ up: boolean; comment: string | null } | null | undefined>(undefined);
  const [pendingDown, setPendingDown] = useState(false);
  const [note, setNote] = useState('');
  const listRef = useRef<FlatList<SupportMessage>>(null);

  const load = useCallback(async () => {
    try {
      setThread(await fetchCaseThread(String(id)));
    } catch {
      setError(t('support.thread.loadFailed'));
    }
  }, [id, t]);

  // `nonce` changes when a support message arrives over Realtime, so replies from the team appear without a refresh.
  useEffect(() => {
    if (!authed) return;
    void (async () => {
      await expireIdleChats();
      await load();
    })();
  }, [authed, load, nonce]);

  const live = thread?.case.live === true;
  const open = thread ? canReply(thread.case) : false;
  const agents = useCaseAgents(authed && live ? String(id) : undefined, nonce);
  const current = agents.find((a) => a.current) ?? null;
  const lastStaff = useMemo(() => [...(thread?.messages ?? [])].reverse().find((m) => m.authorKind === 'staff' && m.agentId), [thread]);
  const answeredBy = agents.find((a) => a.id === lastStaff?.agentId) ?? current;
  const { otherTyping, notifyTyping, stopTyping } = useSupportTyping(authed && live && open ? String(id) : undefined, 'user');

  // Whether this chat was already rated (only asked once the chat has ended).
  useEffect(() => {
    if (!authed || !live || open || !thread) return;
    void fetchMyRating(String(id)).then(setRating);
  }, [authed, live, open, thread, id]);

  useEffect(() => {
    const timer = setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [thread?.messages.length, otherTyping]);

  if (!authed) return <Screen />;

  const agentName = answeredBy?.name ?? null;
  const headerTitle = live ? (current?.name ?? t('support.live.heroTitle')) : (thread?.case.subject ?? t('support.title'));
  const headerSub = !live || !thread ? null : !open ? t('support.live.ended') : current ? (current.online ? t('support.live.agentOnline') : t('support.live.agentAway')) : t('support.live.waiting');

  const header = (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: spacing.xs }}>
      <BackButton onPress={() => router.back()} />
      {live && thread && (
        current ? (
          <AgentAvatar name={current.name} uri={current.avatarUrl} size={40} online={open ? current.online : null} />
        ) : (
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="headset" size={20} color={colors.primaryText} />
          </View>
        )
      )}
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium" numberOfLines={1} style={{ fontWeight: '700' }}>
          {headerTitle}
        </Text>
        {headerSub && (
          <Text variant="caption" color={current?.online && open ? 'success' : 'secondary'} numberOfLines={1}>
            {live && current ? `${t('support.live.supportBadge')} · ${headerSub}` : headerSub}
          </Text>
        )}
      </View>
    </View>
  );

  if (thread === undefined) {
    return (
      <Screen>
        {header}
        {error ? (
          <Text variant="caption" color="error">
            {error}
          </Text>
        ) : (
          <Skeleton height={80} radius={radius.md} />
        )}
      </Screen>
    );
  }
  if (thread === null) {
    return (
      <Screen>
        {header}
        <Text variant="body" color="secondary">
          {t('support.thread.notFound')}
        </Text>
      </Screen>
    );
  }

  const { case: c, messages, appeal } = thread;

  const send = async () => {
    if (!body.trim() || busy) return;
    setBusy(true);
    setError(null);
    stopTyping();
    const r = await replyToCase(c.id, body.trim());
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setBody('');
    void load();
  };

  const submitRating = async (up: boolean, comment?: string) => {
    const r = await rateCase(c.id, up, comment);
    if (!r.ok) return setError(r.error);
    setRating({ up, comment: comment?.trim() || null });
    setPendingDown(false);
  };

  const staffAgent = (m: SupportMessage) => agents.find((a) => a.id === m.agentId) ?? null;

  const renderMessage = ({ item: m, index }: { item: SupportMessage; index: number }) => {
    const mine = m.authorKind === 'user';
    const system = m.authorKind === 'system';
    if (system) {
      return (
        <View style={{ alignSelf: 'center', backgroundColor: colors.surface, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 6, marginVertical: 4, maxWidth: '90%' }}>
          <Text variant="caption" color="secondary" align="center">
            {localizeSupportSystem(m.body, t)}
          </Text>
        </View>
      );
    }
    const prev = messages[index - 1];
    const firstOfGroup = !prev || prev.authorKind !== m.authorKind || prev.agentId !== m.agentId;
    const agent = staffAgent(m);
    return (
      <View style={{ flexDirection: 'row', alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%', alignItems: 'flex-end', gap: spacing.xs, marginTop: firstOfGroup ? spacing.xs : 0 }}>
        {!mine && (firstOfGroup ? <AgentAvatar name={agent?.name ?? 'S'} uri={agent?.avatarUrl} size={28} /> : <View style={{ width: 28 }} />)}
        <View style={{ flexShrink: 1 }}>
          {!mine && firstOfGroup && (
            <Text variant="tiny" color="muted" style={{ marginBottom: 2, marginLeft: 4 }}>
              {agent?.name ?? t('support.thread.team')}
            </Text>
          )}
          <View
            style={[
              {
                paddingHorizontal: spacing.sm + 2,
                paddingVertical: spacing.xs + 2,
                borderRadius: 20,
                borderBottomRightRadius: mine ? 6 : 20,
                borderBottomLeftRadius: mine ? 20 : 6,
                backgroundColor: mine ? colors.primary : colors.surface,
              },
              mine ? undefined : shadow.sm,
            ]}
          >
            <Text variant="body" color={mine ? 'inverse' : 'primary'}>
              {m.body}
            </Text>
            <Text variant="tiny" color={mine ? 'inverse' : 'muted'} style={{ marginTop: 2, opacity: 0.7, alignSelf: 'flex-end' }}>
              {formatRelativeTime(new Date(m.createdAt).getTime())}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const queued = live && open && !current;

  const footer = (
    <View style={{ gap: spacing.xs, paddingTop: spacing.xs }}>
      {otherTyping && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }}>
          <AgentAvatar name={current?.name ?? 'S'} uri={current?.avatarUrl} size={28} />
          <View style={[{ backgroundColor: colors.surface, borderRadius: 20, borderBottomLeftRadius: 6, paddingHorizontal: spacing.sm }, shadow.sm]} accessibilityLabel={t('support.live.typing', { name: current?.name ?? t('support.thread.team') })}>
            <TypingDots />
          </View>
        </View>
      )}
      {queued && (
        <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.xs }}>
          <Ionicons name="time-outline" size={22} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyMedium">{t('support.live.waiting')}</Text>
            <Text variant="caption" color="secondary">
              {t('support.live.waitingHint')}
            </Text>
          </View>
        </View>
      )}
    </View>
  );

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        {header}
        {appeal && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm }}>
            <Text variant="caption" color="secondary">
              {t('support.thread.appealStatus', { status: appeal.status })}
            </Text>
            {appeal.status === 'pending' && (
              <Pressable
                accessibilityRole="button"
                onPress={async () => {
                  const r = await withdrawAppeal(appeal.id);
                  if (!r.ok) setError(r.error);
                  else {
                    void useModerationStore.getState().load();
                    void load();
                  }
                }}
              >
                <Text variant="caption" color="brand">
                  {t('support.thread.withdraw')}
                </Text>
              </Pressable>
            )}
          </View>
        )}
        <FlatList
          ref={listRef}
          style={{ flex: 1 }}
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ gap: 4, paddingVertical: spacing.sm }}
          renderItem={renderMessage}
          ListFooterComponent={footer}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        />
        {open ? (
          <View style={{ paddingTop: spacing.xs, paddingBottom: spacing.xs, gap: spacing.xs }}>
            {error && (
              <Text variant="caption" color="error" accessibilityRole="alert">
                {error}
              </Text>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs }}>
              <View style={{ flex: 1, backgroundColor: colors.inputBackground, borderRadius: 24, paddingHorizontal: spacing.md, paddingVertical: Platform.OS === 'ios' ? 10 : 4, minHeight: 46, justifyContent: 'center' }}>
                <TextInput
                  value={body}
                  onChangeText={(v) => {
                    setBody(v);
                    if (live) (v.trim() ? notifyTyping() : stopTyping());
                  }}
                  onBlur={() => live && stopTyping()}
                  placeholder={live ? t('support.live.reply') : t('support.thread.reply')}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={4000}
                  style={{ color: colors.textPrimary, fontSize: 15, maxHeight: 120, paddingTop: 0, paddingBottom: 0 }}
                />
              </View>
              <Pressable
                onPress={send}
                disabled={!body.trim() || busy}
                accessibilityRole="button"
                accessibilityLabel={t('support.thread.send')}
                style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: body.trim() && !busy ? colors.primary : colors.skeleton }}
              >
                <Ionicons name="send" size={19} color={body.trim() && !busy ? colors.primaryText : colors.textMuted} style={{ marginLeft: 2 }} />
              </Pressable>
            </View>
          </View>
        ) : live ? (
          <View style={{ paddingVertical: spacing.md, gap: spacing.sm }}>
            {rating === undefined ? null : rating ? (
              <View style={{ alignItems: 'center', gap: 4 }}>
                <Ionicons name={rating.up ? 'happy-outline' : 'heart-outline'} size={28} color={colors.primary} />
                <Text variant="bodyMedium">{t('support.live.rateThanks')}</Text>
              </View>
            ) : lastStaff ? (
              <View style={[{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm }, shadow.sm]}>
                <Text variant="h3" align="center">
                  {agentName ? t('support.live.rateTitle', { name: agentName }) : t('support.live.rateTitleTeam')}
                </Text>
                {pendingDown ? (
                  <>
                    <Input value={note} onChangeText={setNote} placeholder={t('support.live.rateNote')} multiline maxLength={500} />
                    <Button label={t('support.live.rateSend')} onPress={() => submitRating(false, note)} fullWidth />
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    {(
                      [
                        { up: true, icon: 'thumbs-up-outline', label: t('support.live.rateUp') },
                        { up: false, icon: 'thumbs-down-outline', label: t('support.live.rateDown') },
                      ] as const
                    ).map((o) => (
                      <Pressable
                        key={String(o.up)}
                        accessibilityRole="button"
                        accessibilityLabel={o.label}
                        onPress={() => (o.up ? submitRating(true) : setPendingDown(true))}
                        style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }}
                      >
                        <Ionicons name={o.icon} size={28} color={o.up ? colors.success : colors.error} />
                        <Text variant="caption" color="secondary">
                          {o.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
                {error && (
                  <Text variant="caption" color="error" accessibilityRole="alert" align="center">
                    {error}
                  </Text>
                )}
              </View>
            ) : null}
            <Button label={t('support.live.newChat')} onPress={() => router.replace('/support/new' as never)} variant="outline" fullWidth />
          </View>
        ) : (
          <View style={{ alignItems: 'center', paddingVertical: spacing.md }}>
            <Text variant="caption" color="secondary">
              {t('support.thread.closed')}
            </Text>
            <Pressable onPress={() => router.replace('/support/new' as never)} accessibilityRole="button">
              <Text variant="caption" color="brand">
                {t('support.thread.startNew')}
              </Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}
