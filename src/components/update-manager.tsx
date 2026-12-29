import { Modal, Pressable, Text, View } from 'react-native';
import { AppIcon, Card, NumericText } from './ui';
import { useUpdates } from '../state/update-state';
import { formatUpdateSize } from '../lib/update-size';

function shortUpdateId(updateId: string) {
  if (!updateId || updateId === 'Latest') return 'Latest';
  return updateId.length > 16 ? `${updateId.slice(0, 8)}…${updateId.slice(-6)}` : updateId;
}

export function UpdateTopButton() {
  const { available, checking, downloading, setModalVisible } = useUpdates();

  if (!available && !checking) return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={available ? 'Open available update' : 'Checking for updates'}
      className="ml-2 min-h-9 flex-row items-center gap-1.5 rounded-full border border-app-accent/25 bg-app-accent-soft px-3 active:opacity-75"
      onPress={() => setModalVisible(true)}
    >
      <AppIcon name={downloading ? 'progress-download' : 'cloud-download-outline'} size={15} tone="accent" />
      <Text className="text-[9px] font-extrabold tracking-[0.7px] text-app-accent">
        {downloading ? 'SYNCING' : checking ? 'CHECKING' : 'UPDATE'}
      </Text>
    </Pressable>
  );
}

export function UpdateManager() {
  const {
    status,
    available,
    checking,
    downloading,
    currentVersion,
    targetVersion,
    assetCount,
    estimatedSizeBytes,
    sizeChecking,
    error,
    modalVisible,
    setModalVisible,
    checkForUpdate,
    downloadAndApply,
  } = useUpdates();

  const showUpToDate = status === 'up-to-date';
  const showError = status === 'error';

  return (
    <Modal
      animationType="fade"
      onRequestClose={() => setModalVisible(false)}
      transparent
      visible={modalVisible}
    >
      <View className="flex-1 items-center justify-center bg-black/65 px-5">
        <View
          accessibilityViewIsModal
          className="w-full max-w-md overflow-hidden rounded-[28px] border border-app-border bg-app-panel"
        >
          <View className="items-center px-5 pb-2 pt-6">
            <View className="relative h-16 w-16 items-center justify-center rounded-[22px] border border-app-accent/25 bg-app-accent-soft">
              <AppIcon
                name={downloading ? 'progress-download' : showError ? 'alert-circle-outline' : available ? 'cloud-download-outline' : 'check-decagram-outline'}
                size={30}
                tone={showError ? 'red' : available ? 'accent' : 'green'}
              />
              {downloading ? (
                <View className="absolute inset-0 rounded-[22px] border border-app-accent/50" />
              ) : null}
            </View>
            <Text className="mt-4 text-center text-xl font-black text-app-text">
              {downloading
                ? 'Downloading update'
                : showError
                  ? 'Update check failed'
                  : showUpToDate
                    ? 'You’re up to date'
                    : available
                      ? 'A new update is ready'
                      : 'Check for updates'}
            </Text>
            <Text className="mt-2 max-w-sm text-center text-xs leading-5 text-app-muted">
              {downloading
                ? 'Keep the app open while the new version is prepared.'
                : showError
                  ? error
                  : showUpToDate
                    ? `BGE Arena is running the latest available release.`
                    : available
                      ? 'Sync the latest improvements without a full app reinstall.'
                      : 'Looking for the newest release available for this app.'}
            </Text>
          </View>

          {available || showUpToDate ? (
            <View className="flex-row gap-3 px-5 pb-5 pt-3">
              <Card className="min-w-0 flex-1 px-3 py-3">
                <Text className="text-[9px] font-bold uppercase tracking-[1px] text-app-muted">Current</Text>
                <NumericText className="mt-1 text-base font-black text-app-text">v{currentVersion}</NumericText>
              </Card>
              <Card className="min-w-0 flex-1 px-3 py-3">
                <Text className="text-[9px] font-bold uppercase tracking-[1px] text-app-muted">
                  {available ? 'Available' : 'Version'}
                </Text>
                <NumericText className="mt-1 text-[13px] font-black text-app-text" numberOfLines={1}>
                  {available ? shortUpdateId(targetVersion) : `v${currentVersion}`}
                </NumericText>
              </Card>
              {available ? (
                <Card className="min-w-0 flex-1 px-3 py-3">
                  <Text className="text-[9px] font-bold uppercase tracking-[1px] text-app-muted">
                    Download size
                  </Text>
                  <NumericText className="mt-1 text-base font-black text-app-text">
                    {sizeChecking
                      ? 'Calculating…'
                      : estimatedSizeBytes !== null
                        ? `Approx. ${formatUpdateSize(estimatedSizeBytes)}`
                        : 'Unavailable'}
                  </NumericText>
                  <Text className="mt-1 text-[9px] text-app-muted">
                    {assetCount > 0 ? `${assetCount} assets` : 'Update bundle'}
                  </Text>
                </Card>
              ) : null}
            </View>
          ) : null}

          <View className="gap-3 border-t border-app-hairline px-5 pb-5 pt-4">
            {available ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: downloading }}
                  className="min-h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-app-accent px-5 active:opacity-80"
                  disabled={downloading}
                  onPress={() => void downloadAndApply()}
                >
                  <AppIcon name="update" size={18} tone="background" />
                  <Text className="text-sm font-extrabold text-app-accent-foreground">
                    {downloading ? 'Preparing update…' : 'Update now'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="min-h-11 items-center justify-center rounded-2xl border border-app-border bg-app-raised active:opacity-75"
                  onPress={() => setModalVisible(false)}
                >
                  <Text className="text-sm font-extrabold text-app-muted">Update later</Text>
                </Pressable>
              </>
            ) : showError ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  className="min-h-12 items-center justify-center rounded-2xl bg-app-accent px-5 active:opacity-80"
                  onPress={() => void checkForUpdate(true)}
                >
                  <Text className="text-sm font-extrabold text-app-accent-foreground">Try again</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  className="min-h-11 items-center justify-center rounded-2xl border border-app-border bg-app-raised"
                  onPress={() => setModalVisible(false)}
                >
                  <Text className="text-sm font-extrabold text-app-muted">Close</Text>
                </Pressable>
              </>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: checking }}
                className="min-h-12 items-center justify-center rounded-2xl bg-app-accent px-5 active:opacity-80"
                disabled={checking}
                onPress={() => {
                  if (showUpToDate) {
                    setModalVisible(false);
                  } else {
                    void checkForUpdate(true);
                  }
                }}
              >
                <Text className="text-sm font-extrabold text-app-accent-foreground">
                  {checking ? 'Checking…' : showUpToDate ? 'Done' : 'Check again'}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}
