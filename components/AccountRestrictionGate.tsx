import React, { useEffect, useState } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme/ThemeContext';
import { Text } from './Text';
import { Button } from './Button';
import { useModerationStore } from '@/store/moderation';
import { useAuthStore } from '@/store/auth';
import { effectiveAccountState, localizeFromLabel, localizeNotice } from '@/lib/moderationClient';

// The full-screen message a restricted seller cannot miss. The state comes from the moderation store, which is kept
// live over Realtime, so it appears the moment staff ban or suspend the account (no restart) and again every time the
// person signs in. A ban blocks the app except the support screens (so they can still appeal or sign out); a suspension
// shows the same message once and can be dismissed, since browsing is still allowed. The server enforces both anyway.
export function AccountRestrictionGate() {
  const { colors, spacing, radius } = useTheme();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const account = useModerationStore((s) => s.account);
  const notices = useModerationStore((s) => s.notices);
  const signedIn = useAuthStore((s) => !!s.session);
  const signOut = useAuthStore((s) => s.signOut);
  const [now, setNow] = useState(() => new Date());
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  const state = effectiveAccountState({ account_status: account.status, suspended_until: account.until }, now);
  const banned = state.status === 'banned';
  const key = `${state.status}:${state.until ?? ''}`;
  const onSupport = pathname.startsWith('/support');
  const visible = signedIn && state.status !== 'active' && !onSupport && (banned || dismissedKey !== key);
  if (!visible) return null;

  const notice = notices.find((n) => n.kind === (banned ? 'ban' : 'suspension'));
  const message = banned
    ? t('support.banner.banned')
    : state.until
      ? t('support.banner.suspended', { date: new Date(state.until).toLocaleString(i18n.language) })
      : t('support.banner.suspendedNoDate');
  const appeal = banned ? 'ban' : 'suspension';

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => (banned ? undefined : setDismissedKey(key))}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.82)', justifyContent: 'center', padding: spacing.lg }}>
        <View style={{ maxHeight: '90%', borderRadius: radius.lg, backgroundColor: colors.surface, padding: spacing.lg }}>
          <ScrollView contentContainerStyle={{ alignItems: 'center' }}>
            <Ionicons name="alert-circle" size={48} color={colors.error} />
            <Text variant="h2" style={{ marginTop: spacing.sm, textAlign: 'center' }}>
              {banned ? t('support.gate.bannedTitle', { defaultValue: 'Your account has been banned' }) : t('support.gate.suspendedTitle', { defaultValue: 'Your account is suspended' })}
            </Text>
            <Text style={{ marginTop: spacing.sm, textAlign: 'center' }} color="secondary">
              {message}
            </Text>
            {notice?.body ? (
              <View style={{ alignSelf: 'stretch', marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.background }}>
                <Text variant="caption" color="secondary">
                  {localizeFromLabel(notice.fromLabel, t)}
                </Text>
                <Text style={{ marginTop: 4 }}>{localizeNotice(notice, t).body}</Text>
              </View>
            ) : null}
            <Text variant="caption" color="secondary" style={{ marginTop: spacing.md, textAlign: 'center' }}>
              {t('support.gate.help', { defaultValue: 'If you think this is a mistake, contact the support team. They will review it and reply to you.' })}
            </Text>
            <View style={{ alignSelf: 'stretch', marginTop: spacing.lg, gap: spacing.sm }}>
              <Button
                fullWidth
                label={t('support.contact')}
                onPress={() => router.push(`/support/new?appeal=${appeal}${notice ? `&noticeId=${notice.id}` : ''}` as never)}
              />
              {banned ? (
                <Button fullWidth variant="outline" label={t('support.gate.signOut', { defaultValue: 'Sign out' })} onPress={() => void signOut()} />
              ) : (
                <Button fullWidth variant="outline" label={t('support.gate.continue', { defaultValue: 'Continue browsing' })} onPress={() => setDismissedKey(key)} />
              )}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
