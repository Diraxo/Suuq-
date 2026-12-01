import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/theme/ThemeContext';
import { push, PermissionStatus } from '@/lib/push';
import { Button } from './Button';
import { BrandSheet, SheetTextButton } from './BrandSheet';

// Contextual nudge for the OS notification permission — shown on Home for signed-in users instead of
// firing the system dialog on every app launch (see lib/push.ts register()). It is a branded bottom
// sheet (it used to be an inline card at the top of the feed that people never noticed). Throttled via
// shouldShowPermissionPrompt() so a "Not now" tap doesn't reappear for days.
// `suppressed` keeps it hidden while another sheet (the near-me prompt) is on screen, so two never stack.
export function NotificationPermissionBanner({ userId, suppressed = false }: { userId: string; suppressed?: boolean }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [status, setStatus] = useState<PermissionStatus | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    push
      .shouldShowPermissionPrompt(userId)
      .then((result) => {
        if (__DEV__) console.log('[notif-sheet] shouldShowPermissionPrompt ->', result);
        if (!cancelled) setStatus(result);
      })
      .catch((err) => {
        // Previously an unhandled rejection: the prompt silently never appeared.
        if (__DEV__) console.log('[notif-sheet] permission check failed:', err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Open shortly after any other sheet has finished closing (two native modals cannot overlap on iOS).
  const wanted = !!status && !suppressed;
  useEffect(() => {
    if (!wanted) {
      setOpen(false);
      return;
    }
    const id = setTimeout(() => setOpen(true), 600);
    return () => clearTimeout(id);
  }, [wanted]);

  if (!status) return null;
  const isDenied = status === 'denied';

  const dismiss = () => {
    push.dismissPermissionPrompt(userId);
    setOpen(false);
    setTimeout(() => setStatus(null), 300);
  };

  const handlePrimary = async () => {
    setOpen(false);
    if (isDenied) {
      await Linking.openSettings();
    } else {
      await push.requestPermissionAndRegister(userId);
    }
    dismiss();
  };

  return (
    <BrandSheet
      visible={open}
      icon="notifications"
      title={t(isDenied ? 'push.prompt.deniedTitle' : 'push.prompt.title')}
      message={t(isDenied ? 'push.prompt.deniedMessage' : 'push.prompt.message')}
      dismissible
      onDismiss={dismiss}
      dismissLabel={t('push.prompt.dismissA11y')}
      actions={
        <>
          <Button
            label={t(isDenied ? 'push.prompt.turnOn' : 'push.prompt.allow')}
            onPress={() => void handlePrimary()}
            fullWidth
            size="lg"
            icon={<Ionicons name="notifications-outline" size={18} color={colors.primaryText} />}
          />
          <SheetTextButton label={t('push.prompt.notNow')} onPress={dismiss} />
        </>
      }
    />
  );
}
