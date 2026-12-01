import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Platform, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/Text';
import { Button } from '@/components/Button';
import { BRAND_BG, openLink, UpdateLogo, WhatsNewList } from '@/components/UpdateParts';
import { useTheme } from '@/theme/ThemeContext';
import { localizeRelease, pickMessage, resolveStoreUrl } from '@/lib/appUpdate';
import { installedVersion, retryAppUpdateCheck, updatePlatform, useAppUpdateStatus } from '@/store/appUpdate';

// Brand indigo, the same field as the splash (app/index.tsx), shown while a first-ever launch waits for the update policy.
const HOLD_BG = BRAND_BG;

/** One version chip of the "installed -> required" transition. */
function VersionChip({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.md, borderRadius: radius.md, backgroundColor: highlight ? BRAND_BG : colors.surface, borderWidth: highlight ? 0 : 1, borderColor: colors.border }}>
      <Text variant="caption" style={{ color: highlight ? 'rgba(255,255,255,0.8)' : colors.textMuted }} numberOfLines={1}>{label}</Text>
      <Text variant="h3" style={{ marginTop: 2, color: highlight ? '#FFFFFF' : colors.textPrimary }} numberOfLines={1}>{value}</Text>
    </View>
  );
}

/**
 * Full-screen, non-dismissible update screen (critical / mandatory release). Mounted once in the root layout above every route, so
 * sign-in, deep links and notification taps (which all navigate beneath it) cannot reach normal screens while an update is required.
 * It is a native Modal so it also covers any modal a screen already has open; hardware back is swallowed on Android, and there is no
 * close, "later" or swipe affordance. iOS uses a full-screen presentation, which has no swipe-down dismissal.
 *
 * Layout: a brand-indigo hero with the logo, then a rounded sheet carrying the message, the installed -> required version transition,
 * the optional "what's new" list, a reassurance line and the store button. Only existing translation keys are used.
 */
export function UpdateRequiredGate() {
  const { t, i18n } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const status = useAppUpdateStatus();
  const pathname = usePathname();
  const [openFailed, setOpenFailed] = useState(false);
  const required = status.decision.kind === 'required';

  useEffect(() => {
    if (!required) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [required]);

  // First-ever launch with no cached policy: hold the app (up to the controller's time limit) instead of flashing normal screens.
  // On a normal launch the animated splash (app/index.tsx) is already on screen and waits for the policy itself.
  if (status.phase === 'checking') {
    if (pathname === '/') return null;
    return (
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: HOLD_BG, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={t('appUpdate.checking')}>
        <ActivityIndicator color="#FFFFFF" />
      </View>
    );
  }
  if (status.decision.kind !== 'required') return null;

  const { storeUrl, message, release, minimumVersion, targetVersion, supportUrl } = status.decision;
  const localized = release ? localizeRelease(release, i18n.language) : null;
  const reason = localized?.description ?? pickMessage(message, i18n.language) ?? t('appUpdate.body');
  const platform = updatePlatform ?? 'android';
  const hasChangelog = !!localized && localized.changelog.length > 0;

  const onUpdate = async () => {
    setOpenFailed(false);
    setOpenFailed(!(await openLink(resolveStoreUrl(platform, storeUrl))));
  };

  return (
    <Modal visible animationType="fade" presentationStyle="fullScreen" statusBarTranslucent onRequestClose={() => {}}>
      <View style={{ flex: 1, backgroundColor: BRAND_BG }} accessibilityViewIsModal>
        {/* Hero: soft concentric glow behind the logo. */}
        <View style={{ height: '32%', minHeight: 190, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          <View style={{ position: 'absolute', width: 300, height: 300, borderRadius: 150, backgroundColor: 'rgba(255,255,255,0.06)' }} />
          <View style={{ position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: 'rgba(255,255,255,0.08)' }} />
          <View style={{ width: 92, height: 92, borderRadius: 26, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 }}>
            <UpdateLogo size={76} />
          </View>
          <View style={{ position: 'absolute', top: '58%', marginLeft: 64, width: 34, height: 34, borderRadius: radius.pill, backgroundColor: colors.warning, borderWidth: 3, borderColor: BRAND_BG, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
          </View>
        </View>

        {/* Sheet */}
        <View style={{ flex: 1, backgroundColor: colors.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden' }}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, alignItems: 'center', padding: spacing.xl, paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
            <View style={{ width: '100%', maxWidth: 440, alignItems: 'center' }}>
              <Text variant="h2" align="center" accessibilityRole="header">{t('appUpdate.title')}</Text>
              {localized ? <Text variant="bodyLg" align="center" style={{ marginTop: spacing.xs, fontWeight: '700' }}>{localized.title}</Text> : null}
              <Text variant="body" color="secondary" align="center" style={{ marginTop: spacing.sm }}>{reason}</Text>

              <View style={{ width: '100%', marginTop: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <VersionChip label={t('appUpdate.required.installed')} value={installedVersion() ?? '?'} />
                <Ionicons name="arrow-forward" size={20} color={colors.textMuted} />
                <VersionChip label={t('appUpdate.required.target')} value={targetVersion || minimumVersion} highlight />
              </View>

              {hasChangelog ? (
                <View style={{ width: '100%', marginTop: spacing.lg }}>
                  <Text variant="bodyMedium" style={{ marginBottom: spacing.sm }}>{t('appUpdate.whatsNew')}</Text>
                  <WhatsNewList items={localized!.changelog} withIcons max={4} />
                </View>
              ) : null}

              <View style={{ width: '100%', marginTop: spacing.lg, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                <Ionicons name="shield-checkmark" size={20} color={BRAND_BG} style={{ marginTop: 1 }} />
                <Text variant="caption" color="secondary" style={{ flex: 1 }}>{t('appUpdate.required.securityNote')}</Text>
              </View>

              <View style={{ marginTop: spacing.xl, width: '100%' }}>
                <Button label={t('appUpdate.cta')} size="lg" fullWidth onPress={() => void onUpdate()} icon={<Ionicons name={Platform.OS === 'ios' ? 'logo-apple-appstore' : 'logo-google-playstore'} size={20} color={colors.primaryText} />} />
              </View>
              {openFailed ? (
                <Text variant="caption" color="error" align="center" style={{ marginTop: spacing.md }} accessibilityRole="alert">
                  {t('appUpdate.openFailed')}
                </Text>
              ) : null}
              {openFailed || status.lastFetchFailed ? (
                <View style={{ marginTop: spacing.sm, alignItems: 'center' }}>
                  {status.lastFetchFailed ? <Text variant="caption" color="muted" align="center">{t('appUpdate.offline')}</Text> : null}
                  <Button label={t('appUpdate.required.checkAgain')} variant="ghost" size="sm" onPress={retryAppUpdateCheck} />
                </View>
              ) : null}
              {supportUrl ? (
                <Button label={t('appUpdate.required.support')} variant="ghost" size="sm" onPress={() => void openLink(supportUrl)} icon={<Ionicons name="help-buoy-outline" size={18} color={colors.primary} />} />
              ) : null}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
