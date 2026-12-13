import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { Icon, type IconName } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/AuthProvider';
import { deleteAccount, signOut } from '@/features/auth/authService';
import { formatCompactCount } from '@/features/notes/format';
import { useArchiveStats } from '@/features/profile/useArchiveStats';
import { getInitials } from '@/features/profile/initials';
import { useProfile } from '@/features/profile/useProfile';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

const AVATAR_SIZE = 88;

export function ProfileScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { state, retry } = useProfile();
  const [busy, setBusy] = useState<'signOut' | 'delete' | undefined>();
  const [errorMessage, setErrorMessage] = useState<string | undefined>();
  const inFlight = useRef(false);

  const email = user?.email ?? null;
  const profile = state.status === 'ready' ? state.profile : undefined;
  const displayName = profile?.displayName ?? null;

  /** One account action at a time; success changes auth state and the route guard leaves this screen. */
  async function runAccountAction(kind: 'signOut' | 'delete', action: typeof signOut) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(kind);
    setErrorMessage(undefined);
    try {
      const result = await action();
      if (!result.ok) setErrorMessage(result.failure.message);
    } finally {
      inFlight.current = false;
      setBusy(undefined);
    }
  }

  function confirmDelete() {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account and everything in it. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete account',
          style: 'destructive',
          onPress: () => {
            runAccountAction('delete', deleteAccount);
          },
        },
      ],
    );
  }

  const stats = useArchiveStats();
  const stat = (value: number | undefined) =>
    value === undefined ? '–' : formatCompactCount(value);

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={styles.backButton}>
          <Icon name="arrow-back" />
        </Pressable>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          Profile
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.identityCard}>
          <View style={styles.avatar} accessible accessibilityLabel="Profile picture placeholder">
            <Text variant="title">{getInitials(displayName, email)}</Text>
          </View>

          {state.status === 'loading' ? (
            <ActivityIndicator color={colors.textSecondary} accessibilityLabel="Loading profile" />
          ) : null}

          {displayName ? (
            <Text variant="title" style={styles.centered} numberOfLines={2}>
              {displayName}
            </Text>
          ) : null}
          {email ? (
            <Text
              variant="bodySmall"
              color="textSecondary"
              style={styles.centered}
              numberOfLines={1}>
              {email}
            </Text>
          ) : null}
          <View style={styles.chipRow}>
            {profile ? (
              <View style={styles.planChip}>
                <Text variant="caption">{profile.plan === 'pro' ? 'Pro plan' : 'Free plan'}</Text>
              </View>
            ) : null}
            <View style={styles.planChip}>
              <View style={styles.dot} />
              <Text variant="caption">Stored on this phone</Text>
            </View>
          </View>

          {state.status === 'error' ? (
            <View style={styles.inlineError}>
              <Text variant="bodySmall" color="textSecondary" style={styles.centered}>
                Could not load your profile details.
              </Text>
              <Button label="Try again" variant="secondary" onPress={retry} />
            </View>
          ) : null}
        </View>

        <View style={styles.statRow}>
          <StatTile value={stat(stats?.folios)} label="Scanned Folios" />
          <StatTile value={stat(stats?.stickies)} label="Sticky Jottings" />
          <StatTile value={stat(stats?.words)} label="Words Indexed" />
        </View>

        <View style={styles.panel}>
          <View style={styles.panelHeader}>
            <Icon name="cloud-off" size={22} />
            <Text variant="heading" style={styles.flex}>
              Storage
            </Text>
            <Text variant="caption" color="textSecondary">
              Local only
            </Text>
          </View>
          <Text variant="bodySmall" color="textSecondary">
            Your notes, stickies and page images are kept on this phone. Syncing to your account is
            coming soon.
          </Text>
          <View style={styles.engineCard}>
            <View style={styles.engineHeader}>
              <Icon name="auto-fix-high" size={18} />
              <Text variant="bodyStrong" style={styles.flex}>
                OCR Engine
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Configure OCR engine. Coming soon."
                onPress={() => showComingSoon('OCR engine settings')}
                style={styles.configure}>
                <Text variant="caption">Configure</Text>
              </Pressable>
            </View>
            <Text variant="bodySmall" color="textSecondary">
              On-device (Google ML Kit) first, then improved in the cloud with Google Gemini. Pages
              are sent to Google only to be read.
            </Text>
          </View>
        </View>

        <Text variant="overline" color="textSecondary" style={styles.sectionLabel}>
          Archive & reading preferences
        </Text>
        <View style={styles.list}>
          <SettingRow
            icon="crop-free"
            title="Optical Capture Presets"
            detail="Auto-detect page corners · High contrast"
            onPress={() => showComingSoon('Optical capture presets')}
          />
          <SettingRow
            icon="psychology"
            title="AI Model & Synthesis"
            detail="Auto footnotes · Highlight-to-explain"
            onPress={() => showComingSoon('AI model settings')}
          />
          <SettingRow
            icon="ios-share"
            title="Export Formats"
            detail="Markdown, PDF Folio, Obsidian, Notion"
            onPress={() => showComingSoon('Export formats')}
          />
          <SettingRow
            icon="cast"
            title="Offline E-Paper Sync"
            detail="Push to e-ink readers"
            toggle
            last
          />
        </View>

        <Text variant="overline" color="textSecondary" style={styles.sectionLabel}>
          Security
        </Text>
        <View style={styles.list}>
          <SettingRow
            icon="vpn-key"
            title="Password & Sign-in"
            detail="Change your password"
            onPress={() => showComingSoon('Changing your password')}
          />
          <SettingRow
            icon="face"
            title="Biometric Lock"
            detail="Require fingerprint or face on launch"
            toggle
            last
          />
        </View>

        {errorMessage ? (
          <View
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={styles.errorBanner}>
            <Text variant="bodySmall" color="danger">
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Export complete archive. Coming soon."
          onPress={() => showComingSoon('Exporting your archive')}
          style={styles.wideButton}>
          <Icon name="archive" size={20} />
          <Text variant="bodyStrong">Export Complete Archive (.zip)</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          accessibilityState={{ disabled: busy !== undefined, busy: busy === 'signOut' }}
          disabled={busy !== undefined}
          onPress={() => runAccountAction('signOut', signOut)}
          style={[styles.wideButton, busy !== undefined && styles.dim]}>
          {busy === 'signOut' ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <Icon name="logout" size={20} color="danger" />
          )}
          <Text variant="bodyStrong" color="danger" numberOfLines={1}>
            {displayName ? `Sign Out of ${displayName}` : 'Sign Out'}
          </Text>
        </Pressable>
        <Button
          label="Delete account"
          variant="ghost"
          loading={busy === 'delete'}
          disabled={busy === 'signOut'}
          accessibilityHint="Permanently deletes your account"
          onPress={confirmDelete}
        />

        <Text variant="caption" color="textMuted" style={styles.centered}>
          Inked v{Constants.expoConfig?.version ?? ''}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.statTile} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text variant="title">{value}</Text>
      <Text variant="caption" color="textSecondary" style={styles.centered}>
        {label}
      </Text>
    </View>
  );
}

type SettingRowProps = {
  icon: IconName;
  title: string;
  detail: string;
  onPress?: () => void;
  /** A switch that is off and disabled because the feature is not built yet. */
  toggle?: boolean;
  last?: boolean;
};

function SettingRow({ icon, title, detail, onPress, toggle, last }: SettingRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. Coming soon.`}
      onPress={onPress ?? (() => showComingSoon(title))}
      style={[styles.row, !last && styles.rowDivider]}>
      <View style={styles.rowIcon}>
        <Icon name={icon} size={20} color="textSecondary" />
      </View>
      <View style={styles.flex}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="caption" color="textSecondary">
          {detail}
        </Text>
      </View>
      {toggle ? (
        <View style={styles.soonTag}>
          <Text variant="overline" color="textSecondary">
            Soon
          </Text>
        </View>
      ) : (
        <Icon name="chevron-right" size={22} color="textSecondary" />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.sm,
  },
  backButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg, gap: spacing.xl },
  identityCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.surfaceInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: { flex: 1 },
  dim: { opacity: 0.5 },
  centered: { textAlign: 'center' },
  chipRow: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
  statRow: { flexDirection: 'row', gap: spacing.md },
  statTile: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.md,
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  engineCard: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.background,
  },
  engineHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  configure: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceRaised,
  },
  sectionLabel: { marginBottom: -spacing.md, paddingHorizontal: spacing.xs },
  list: { backgroundColor: colors.surface, borderRadius: radii.xl, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    minHeight: MIN_TOUCH_TARGET + spacing.lg,
  },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  rowIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  soonTag: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
  },
  wideButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  planChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceRaised,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  inlineError: { alignSelf: 'stretch', gap: spacing.md },
  errorBanner: {
    backgroundColor: colors.dangerSurface,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  actions: { gap: spacing.sm },
});
