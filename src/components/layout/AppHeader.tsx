import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { useProfile } from '@/features/profile/useProfile';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

export type AppHeaderProps = {
  /** Line under the brand name, e.g. "Knowledge & Synthesis". */
  subtitle: string;
  /**
   * The plainer bar of the Filing design: no menu button, no plan tag, a bare search
   * icon and an uppercase subtitle. Default false (the Notes design).
   */
  compact?: boolean;
};

/**
 * Top bar of the main tabs, as designed: menu, logo, brand with plan tag and subtitle,
 * search and profile. Menu and search have no feature yet and say so when pressed.
 */
export function AppHeader({ subtitle, compact = false }: AppHeaderProps) {
  const { state } = useProfile();
  const plan = !compact && state.status === 'ready' ? state.profile.plan.toUpperCase() : null;

  return (
    <View style={styles.bar}>
      {!compact ? (
        <RoundButton icon="menu" label="Menu" onPress={() => showComingSoon('The menu')} />
      ) : null}
      <View style={styles.logo} accessibilityElementsHidden importantForAccessibility="no">
        <Icon name="edit" color="onPrimary" />
      </View>
      <View style={styles.brand}>
        <View style={styles.brandRow}>
          <Text variant="heading" numberOfLines={1}>
            INKED
          </Text>
          {plan ? (
            <View style={styles.plan}>
              <Text variant="overline" color="textSecondary">
                {plan}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          variant="caption"
          color="textSecondary"
          numberOfLines={1}
          style={compact ? styles.subtitleCaps : undefined}>
          {subtitle}
        </Text>
      </View>
      <RoundButton
        icon="search"
        label="Search"
        bare={compact}
        onPress={() => showComingSoon('Search')}
      />
      <ProfileButton />
    </View>
  );
}

function RoundButton({
  icon,
  label,
  bare = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  /** No circle around the icon. */
  bare?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Not available yet"
      onPress={onPress}
      style={[styles.round, bare && styles.bare]}>
      <Icon name={icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  round: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bare: { backgroundColor: 'transparent', borderWidth: 0 },
  subtitleCaps: { textTransform: 'uppercase', letterSpacing: 1.2, fontSize: 11 },
  logo: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.sm,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: { flex: 1, minWidth: 0 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  plan: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
});
