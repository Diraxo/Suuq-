import { useState } from 'react';
import { Modal, View, Pressable, Alert } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Text } from '@/components/Text';
import { Button } from '@/components/Button';
import { useTheme } from '@/theme/ThemeContext';
import { useAuthStore } from '@/store/auth';
import { useAuthPromptStore } from '@/store/authPrompt';
import { performGoogleSignIn, performAppleSignIn, announceSignInSuccess } from '@/lib/authFlow';
import { AppleSignInButton } from '@/components/AppleSignInButton';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';

export function AuthPromptModal() {
  const { t } = useTranslation();
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const visible = useAuthPromptStore((s) => s.visible);
  const hide = useAuthPromptStore((s) => s.hide);
  const onSuccess = useAuthPromptStore((s) => s.onSuccess);
  const onCancel = useAuthPromptStore((s) => s.onCancel);
  const [signingIn, setSigningIn] = useState(false);
  const [signingProvider, setSigningProvider] = useState<'google' | 'apple' | null>(null);

  const dismiss = () => {
    const cancel = onCancel;
    hide();
    cancel?.();
  };

  const runSignIn = async (provider: 'google' | 'apple', perform: () => Promise<{ error?: string }>) => {
    setSigningProvider(provider);
    setSigningIn(true);
    let error: string | undefined;
    try {
      ({ error } = await perform());
    } catch {
      error = t('components.authPrompt.signInIncomplete');
    } finally {
      setSigningIn(false);
    }
    if (error) {
      Alert.alert(t('components.authPrompt.signInFailedTitle'), error);
      return;
    }
    if (!useAuthStore.getState().session) {
      // User cancelled the sign-in sheet — stay on the prompt.
      return;
    }
    const run = onSuccess;
    hide();
    await announceSignInSuccess();
    // Let the "Welcome to SUUQEEYE!" snackbar register before jumping straight
    // into the action that required sign-in (e.g. opening Sell) — otherwise
    // the confirmation and the next screen render on the same frame and the
    // user never actually sees it.
    await new Promise((resolve) => setTimeout(resolve, 400));
    run?.();
  };

  const handleGoogleSignIn = () => runSignIn('google', performGoogleSignIn);
  const handleAppleSignIn = () => runSignIn('apple', performAppleSignIn);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={dismiss}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
        <Pressable style={{ flex: 1 }} onPress={dismiss} accessibilityRole="button" accessibilityLabel={t('components.authPrompt.dismiss')} />
        <View
          style={{
            backgroundColor: colors.surfaceElevated,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            padding: spacing.lg,
            paddingBottom: spacing.xl + insets.bottom,
          }}
        >
          <Text variant="h2" align="center">
            {t('components.authPrompt.title')}
          </Text>
          <Text variant="body" color="secondary" align="center" style={{ marginTop: spacing.xs }}>
            {t('components.authPrompt.subtitle')}
          </Text>

          <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
            <GoogleSignInButton
              label={t('components.authPrompt.continueWithGoogle', { provider: 'Google' })}
              onPress={handleGoogleSignIn}
              loading={signingIn && signingProvider === 'google'}
              disabled={signingIn}
            />
            <AppleSignInButton
              onPress={handleAppleSignIn}
              loading={signingIn && signingProvider === 'apple'}
              disabled={signingIn}
            />
            <Button label={t('components.authPrompt.notNow')} variant="ghost" onPress={dismiss} fullWidth size="lg" />
          </View>
        </View>
      </View>
    </Modal>
  );
}
