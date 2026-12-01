import { useCallback, useEffect, useState } from 'react';
import { View, Pressable, ActivityIndicator, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme/ThemeContext';
import { LocIndex, LocNode, Lang, countryOf, displayName } from '@/lib/locationTree';
import { LocateResult, locateNearestPlace } from '@/lib/geoLocate';
import { useLocationsStore } from '@/store/locations';
import { BrandSheet, SheetTextButton } from './BrandSheet';
import { Button } from './Button';
import { Text } from './Text';

// "Find listings near me" — suggests a place, never imposes one. Shown as a branded bottom sheet so it is
// always in front of the feed (it used to be an inline card at the top of Home that was easy to miss, and
// the result — "Use this" — appeared out of sight). Location is requested only when the user taps the
// button (a one-off, foreground, approximate fix; see lib/geoLocate.ts), the result is shown for
// confirmation, and only the chosen directory place is applied. Coordinates are not kept.
// Independent of the notification permission.

type Phase =
  | { name: 'idle' }
  | { name: 'locating' }
  | { name: 'result'; result: Exclude<LocateResult, { status: 'match' }> }
  | { name: 'confirm'; node: LocNode };

type Props = {
  index: LocIndex;
  lang: Lang;
  visible: boolean;
  /**
   * First-launch mode: false means the sheet has no close button and cannot be swiped or tapped away —
   * the person must use "Find listings near me" or "Choose manually". When they opened it themselves
   * from the locate icon it is dismissible.
   */
  dismissible: boolean;
  /** The user confirmed (or picked a nearby suggestion): apply this directory place. */
  onApply: (node: LocNode) => void;
  /** Open the full manual country/city picker. */
  onChooseManually: () => void;
  /** Close without choosing (only reachable when `dismissible`). */
  onClose: () => void;
};

export function NearMeCard({ index, lang, visible, dismissible, onApply, onChooseManually, onClose }: Props) {
  const { colors, spacing, radius } = useTheme();
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  // Start from the first step each time it is opened again (after the close animation has finished).
  useEffect(() => {
    if (visible) return;
    const id = setTimeout(() => setPhase({ name: 'idle' }), 400);
    return () => clearTimeout(id);
  }, [visible]);

  const label = (n: LocNode) => {
    const country = countryOf(index, n.id);
    return country && country.id !== n.id ? `${displayName(n, lang)}, ${displayName(country, lang)}` : displayName(n, lang);
  };

  const find = useCallback(async () => {
    setPhase({ name: 'locating' });
    // Verified coordinates (migration 0061) if they have loaded; waits briefly, then falls back to the built-in list.
    const coords = await useLocationsStore.getState().ensureCoords();
    const result = await locateNearestPlace(index, coords);
    if (result.status === 'match') setPhase({ name: 'confirm', node: result.match.node });
    else setPhase({ name: 'result', result });
  }, [index]);

  const manual = (primary = false) =>
    primary ? <Button label={t('nearMe.chooseManually')} onPress={onChooseManually} fullWidth /> : <SheetTextButton label={t('nearMe.chooseManually')} onPress={onChooseManually} />;

  let icon: keyof typeof Ionicons.glyphMap = 'location';
  let title = t('nearMe.title');
  let message: string | null = t('nearMe.message');
  let hero: React.ReactNode = undefined;
  let extra: React.ReactNode = null;
  let actions: React.ReactNode = (
    <>
      <Button label={t('nearMe.findNear')} onPress={() => void find()} fullWidth size="lg" icon={<Ionicons name="navigate" size={18} color={colors.primaryText} />} />
      {manual()}
    </>
  );

  if (phase.name === 'locating') {
    message = t('nearMe.locating');
    hero = <ActivityIndicator color={colors.primaryText} />;
    actions = null;
  } else if (phase.name === 'confirm') {
    const place = label(phase.node);
    icon = 'checkmark';
    title = place;
    message = t('nearMe.confirmMessage');
    actions = (
      <>
        <Button label={t('home.showListingsIn', { name: displayName(phase.node, lang) })} onPress={() => onApply(phase.node)} fullWidth size="lg" />
        <SheetTextButton label={t('nearMe.change')} onPress={onChooseManually} />
      </>
    );
  } else if (phase.name === 'result') {
    const r = phase.result;
    icon = 'location-outline';
    title = t('nearMe.noMatchTitle');
    if (r.status === 'denied') {
      icon = 'location-outline';
      title = t('nearMe.deniedTitle');
      message = t('nearMe.deniedMessage');
      actions = (
        <>
          {manual(true)}
          {!r.canAskAgain && <SheetTextButton label={t('nearMe.openSettings')} onPress={() => void Linking.openSettings()} />}
        </>
      );
    } else if (r.status === 'unsupported') {
      title = t('nearMe.unsupportedTitle');
      message = t('nearMe.unsupportedMessage');
      actions = manual(true);
    } else if (r.status === 'no-match') {
      message = t(r.match.reason === 'border' ? 'nearMe.borderMessage' : r.match.reason === 'outside' ? 'nearMe.outsideMessage' : 'nearMe.noMatchMessage');
      actions = manual(true);
      if (r.match.nearby.length) {
        extra = (
          <View style={{ alignSelf: 'stretch', marginTop: spacing.md }}>
            <Text variant="caption" color="secondary" align="center">
              {t('nearMe.nearbyMarkets')}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.xs }}>
              {r.match.nearby.map(({ node }) => (
                <Pressable
                  key={node.id}
                  onPress={() => onApply(node)}
                  accessibilityRole="button"
                  accessibilityLabel={t('home.showListingsIn', { name: displayName(node, lang) })}
                  style={{ paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.primary }}
                >
                  <Text variant="bodyMedium" color="brand">
                    {label(node)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        );
      }
    } else {
      icon = 'warning-outline';
      title = t('nearMe.unavailableTitle');
      message = t(r.status === 'timeout' ? 'nearMe.timeoutMessage' : r.status === 'services-off' ? 'nearMe.servicesOffMessage' : 'nearMe.errorMessage');
      actions = (
        <>
          <Button label={t('nearMe.tryAgain')} onPress={() => void find()} fullWidth size="lg" />
          {manual()}
        </>
      );
    }
  }

  return (
    <BrandSheet
      visible={visible}
      icon={icon}
      title={title}
      message={message}
      hero={hero}
      actions={actions}
      dismissible={dismissible && phase.name !== 'locating'}
      onDismiss={onClose}
      dismissLabel={t('nearMe.dismissA11y')}
    >
      {extra}
    </BrandSheet>
  );
}
