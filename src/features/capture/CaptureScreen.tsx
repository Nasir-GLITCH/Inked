import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/ui/Icon';
import { showComingSoon } from '@/components/ui/comingSoon';
import { Text } from '@/components/ui/Text';
import { useBatch } from '@/features/batch/BatchProvider';
import { MAX_BATCH_PAGES } from '@/features/batch/batchReducer';
import { useAddPages } from '@/features/batch/useAddPages';
import { ProfileButton } from '@/features/profile/ProfileButton';
import { colors, MIN_TOUCH_TARGET, radii, spacing } from '@/theme';

import { scanPages } from './documentScanner';
import { pickImages } from './imageImport';

type FlashMode = 'auto' | 'on' | 'off';

const FLASH_NEXT: Record<FlashMode, FlashMode> = { auto: 'on', on: 'off', off: 'auto' };
const FLASH_LABEL: Record<FlashMode, string> = { auto: 'AUTO', on: 'ON', off: 'OFF' };
const FLASH_ICON: Record<FlashMode, IconName> = {
  auto: 'flash-auto',
  on: 'flash-on',
  off: 'flash-off',
};

const MODES = ['Document', 'Book Spread', 'Handwritten Jot'] as const;

/**
 * Capture tab: a live camera. Each photo becomes a page in the batch; the Batch button
 * opens the queue. Import and the Google scanner add pages to the same batch.
 */
export function CaptureScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const { pages, addImages } = useBatch();
  const { addFrom, busy, notice } = useAddPages();
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<ComponentRef<typeof CameraView>>(null);
  const [flash, setFlash] = useState<FlashMode>('auto');
  const [grid, setGrid] = useState(false);
  const [ready, setReady] = useState(false);
  const [shooting, setShooting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const count = pages.length;
  const full = count >= MAX_BATCH_PAGES;

  async function capture(source: Parameters<typeof addFrom>[0]) {
    if (await addFrom(source)) router.push('/batch');
  }

  async function shoot() {
    if (shooting || !ready || full) return;
    setShooting(true);
    setProblem(null);
    try {
      const photo = await camera.current?.takePictureAsync({ quality: 0.9 });
      if (!photo?.uri) throw new Error('no photo');
      addImages([photo.uri]);
    } catch {
      setProblem('The photo could not be taken. Please try again.');
    } finally {
      setShooting(false);
    }
  }

  const granted = permission?.granted === true;

  return (
    <SafeAreaView style={styles.root} edges={['top']}>
      <View style={styles.header}>
        <Text variant="heading" accessibilityRole="header" style={styles.flex}>
          Camera Capture
        </Text>
        <ProfileButton />
      </View>

      <View style={styles.viewfinder}>
        {granted && focused ? (
          <CameraView
            ref={camera}
            style={StyleSheet.absoluteFill}
            facing="back"
            flash={flash}
            onCameraReady={() => setReady(true)}
            onMountError={() => setProblem('The camera could not be started.')}
          />
        ) : null}

        {!granted ? (
          <View style={styles.permission}>
            <Icon name="photo-camera" size={32} color="textSecondary" />
            <Text variant="heading" style={styles.centered}>
              Camera access needed
            </Text>
            <Text variant="bodySmall" color="textSecondary" style={styles.centered}>
              Inked uses the camera only to photograph your pages. You can also import photos or use
              the page scanner.
            </Text>
            {permission === null ? null : permission.canAskAgain ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Allow camera"
                onPress={() => void requestPermission()}
                style={styles.allow}>
                <Text variant="bodyStrong" color="onPrimary">
                  Allow camera
                </Text>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                onPress={() => void Linking.openSettings()}
                style={styles.allow}>
                <Text variant="bodyStrong" color="onPrimary">
                  Open settings
                </Text>
              </Pressable>
            )}
          </View>
        ) : null}

        {granted && grid ? (
          <View style={styles.gridLines} pointerEvents="none">
            <View style={[styles.gridV, { left: '33.33%' }]} />
            <View style={[styles.gridV, { left: '66.66%' }]} />
            <View style={[styles.gridH, { top: '33.33%' }]} />
            <View style={[styles.gridH, { top: '66.66%' }]} />
          </View>
        ) : null}

        <View style={styles.topControls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Flash ${FLASH_LABEL[flash].toLowerCase()}`}
            onPress={() => setFlash(FLASH_NEXT[flash])}
            style={styles.pill}>
            <Icon name={FLASH_ICON[flash]} size={18} />
            <Text variant="bodyStrong">{FLASH_LABEL[flash]}</Text>
          </Pressable>
          <View style={styles.pill} accessible accessibilityLabel={`Folio page ${count + 1}`}>
            <Icon name="crop-free" size={18} />
            <Text variant="bodyStrong">{`Folio Page #${count + 1}`}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Grid lines"
            accessibilityState={{ selected: grid }}
            onPress={() => setGrid(!grid)}
            style={[styles.round, grid && styles.roundOn]}>
            <Icon name="grid-on" size={18} color={grid ? 'onPrimary' : 'text'} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Camera settings. Coming soon."
            onPress={() => showComingSoon('Camera settings')}
            style={styles.round}>
            <Icon name="tune" size={18} />
          </Pressable>
        </View>

        <View style={styles.frame} pointerEvents="none">
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
        </View>

        <View style={styles.hint} pointerEvents="none">
          <Icon name="center-focus-strong" size={18} />
          <Text variant="bodySmall" numberOfLines={1}>
            Line the page up inside the frame
          </Text>
        </View>
      </View>

      <View style={styles.modes} accessibilityRole="tablist">
        {MODES.map((mode) => {
          const selected = mode === 'Document';
          return (
            <Pressable
              key={mode}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={selected ? mode : `${mode}. Coming soon.`}
              onPress={selected ? undefined : () => showComingSoon(`${mode} mode`)}
              style={[styles.mode, selected && styles.modeOn]}>
              <Text variant="bodySmall" color={selected ? 'onPrimary' : 'text'} numberOfLines={1}>
                {mode}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.chipRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Auto-crop with the page scanner"
          disabled={busy || full}
          onPress={() => void capture(scanPages)}
          style={styles.chip}>
          <Icon name="crop" size={16} />
          <Text variant="bodySmall">Auto-Crop Scan</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Black and white contrast. Coming soon."
          onPress={() => showComingSoon('B&W contrast')}
          style={styles.chip}>
          <Icon name="contrast" size={16} color="textSecondary" />
          <Text variant="bodySmall" color="textSecondary">
            B&W Contrast
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Deskew. Coming soon."
          onPress={() => showComingSoon('Deskew')}
          style={styles.chip}>
          <Icon name="straighten" size={16} color="textSecondary" />
          <Text variant="bodySmall" color="textSecondary">
            Deskew
          </Text>
        </Pressable>
      </View>

      {notice || problem ? (
        <View accessible accessibilityRole="alert" style={styles.alert}>
          <Text variant="bodySmall" color="danger">
            {notice ?? problem}
          </Text>
        </View>
      ) : null}

      <View style={styles.dock}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Import photos"
          disabled={busy || full}
          onPress={() => void capture(pickImages)}
          style={styles.side}>
          <View style={styles.sideBox}>
            <Icon name="photo-library" size={22} />
          </View>
          <Text variant="caption">Import</Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled: !granted || !ready || shooting || full }}
          disabled={!granted || !ready || shooting || full}
          onPress={() => void shoot()}
          style={styles.shutterRing}>
          <View style={[styles.shutter, (!granted || !ready || full) && styles.dim]}>
            <Icon name="camera" size={28} color="onPrimary" />
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Batch, ${count} of ${MAX_BATCH_PAGES} pages`}
          disabled={count === 0}
          onPress={() => router.push('/batch')}
          style={styles.side}>
          <View style={[styles.sideBox, count === 0 && styles.dim]}>
            <Icon name="layers" size={20} />
            <Text variant="caption">{`${count}/${MAX_BATCH_PAGES}`}</Text>
          </View>
          <Text variant="caption">Batch</Text>
        </Pressable>
      </View>

      <Text variant="caption" color="textSecondary" style={styles.footer}>
        Hold steady. Pages are read on your phone and also sent to Google for cloud reading.
      </Text>
    </SafeAreaView>
  );
}

const CORNER = 26;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  dim: { opacity: 0.4 },
  centered: { textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  viewfinder: {
    flex: 1,
    margin: spacing.lg,
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  permission: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  allow: {
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
  },
  topControls: {
    position: 'absolute',
    top: spacing.md,
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
  },
  round: {
    width: 40,
    height: 40,
    marginLeft: 'auto',
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  roundOn: { backgroundColor: colors.primary },
  frame: { ...StyleSheet.absoluteFill, margin: 56, marginBottom: 64 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: colors.text },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 8 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 8 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 8 },
  br: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  gridLines: StyleSheet.absoluteFill,
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: colors.textSecondary,
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.textSecondary,
  },
  hint: {
    position: 'absolute',
    bottom: spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.overlay,
  },
  modes: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    padding: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  mode: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  modeOn: { backgroundColor: colors.primary },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  alert: {
    margin: spacing.lg,
    marginBottom: 0,
    backgroundColor: colors.dangerSurface,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    margin: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: colors.surface,
  },
  side: { alignItems: 'center', gap: spacing.xs, minWidth: 64 },
  sideBox: {
    width: 56,
    height: 56,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceRaised,
  },
  shutterRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.textSecondary,
  },
  shutter: {
    width: 62,
    height: 62,
    borderRadius: 31,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  footer: { textAlign: 'center', paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
});
