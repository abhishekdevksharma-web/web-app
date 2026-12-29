import Constants from 'expo-constants';
import {
  checkForUpdateAsync,
  fetchUpdateAsync,
  isEnabled,
  reloadAsync,
  manifest,
  type Manifest,
} from 'expo-updates';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { getUpdateVersion, isPatchUpdate } from '../lib/update-version';
import {
  estimateUpdateSizeBytes,
  getUpdateSizeBytes,
  shouldPromptForPatchUpdate,
} from '../lib/update-size';

type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'downloaded'
  | 'up-to-date'
  | 'error';

type UpdateContextValue = {
  status: UpdateStatus;
  available: boolean;
  checking: boolean;
  downloading: boolean;
  currentVersion: string;
  targetVersion: string;
  updateId: string;
  assetCount: number;
  estimatedSizeBytes: number | null;
  sizeChecking: boolean;
  error: string;
  modalVisible: boolean;
  setModalVisible: (visible: boolean) => void;
  checkForUpdate: (showResult?: boolean) => Promise<void>;
  downloadAndApply: () => Promise<void>;
};

const UpdateContext = createContext<UpdateContextValue | null>(null);

function getUpdateManifestId(updateManifest: unknown) {
  if (!updateManifest || typeof updateManifest !== 'object') return '';
  const record = updateManifest as Record<string, unknown>;
  return typeof record.id === 'string' ? record.id : '';
}

function getManifestAssetCount(updateManifest: unknown) {
  if (!updateManifest || typeof updateManifest !== 'object') {
    return 0;
  }
  const record = updateManifest as Record<string, unknown>;
  return Array.isArray(record.assets) ? record.assets.length : 0;
}

export function UpdateProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<UpdateStatus>('idle');
  const [available, setAvailable] = useState(false);
  const [targetManifest, setTargetManifest] = useState<Manifest | null>(null);
  const [estimatedSizeBytes, setEstimatedSizeBytes] = useState<number | null>(null);
  const [sizeChecking, setSizeChecking] = useState(false);
  const [error, setError] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const checkingRef = useRef(false);
  const sizeEstimateRequestId = useRef(0);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);
  const currentVersion =
    getUpdateVersion(manifest) ||
    getUpdateVersion(Constants.expoConfig) ||
    Constants.nativeAppVersion ||
    Constants.expoConfig?.version ||
    '1.0.0';

  const checkForUpdate = useCallback(async (showResult = false) => {
    if (!isEnabled || checkingRef.current) return;
    checkingRef.current = true;
    setStatus('checking');
    setError('');

    try {
      const result = await checkForUpdateAsync();
      if (result.isAvailable) {
        const nextVersion = getUpdateVersion(result.manifest);
        const isPatch = isPatchUpdate(currentVersion, nextVersion);
        if (isPatch) {
          const estimateRequestId = ++sizeEstimateRequestId.current;
          let sizeBytes = getUpdateSizeBytes(result.manifest);
          setAvailable(false);
          setTargetManifest(null);
          setEstimatedSizeBytes(null);
          setSizeChecking(sizeBytes === null);
          setModalVisible(false);
          if (sizeBytes === null) {
            sizeBytes = await estimateUpdateSizeBytes(result.manifest);
          }
          if (sizeEstimateRequestId.current !== estimateRequestId) return;

          setEstimatedSizeBytes(sizeBytes);
          setSizeChecking(false);
          if (shouldPromptForPatchUpdate(sizeBytes)) {
            setAvailable(true);
            setTargetManifest(result.manifest);
            setStatus('available');
            setModalVisible(true);
            return;
          }

          setEstimatedSizeBytes(null);
          setStatus('downloading');
          try {
            const downloadResult = await fetchUpdateAsync();
            if (downloadResult.isNew) {
              setStatus('downloaded');
            } else {
              setStatus('up-to-date');
            }
          } catch (cause) {
            setStatus('error');
            setError(cause instanceof Error ? cause.message : 'The patch update could not be installed.');
            setModalVisible(true);
          }
          return;
        }

        setAvailable(true);
        setTargetManifest(result.manifest);
        const estimateRequestId = ++sizeEstimateRequestId.current;
        const publishedSizeBytes = getUpdateSizeBytes(result.manifest);
        setEstimatedSizeBytes(publishedSizeBytes);
        setSizeChecking(publishedSizeBytes === null);
        setStatus('available');
        setModalVisible(true);
        if (publishedSizeBytes === null) {
          void estimateUpdateSizeBytes(result.manifest)
            .then((size) => {
              if (sizeEstimateRequestId.current !== estimateRequestId) return;
              setEstimatedSizeBytes(size);
              setSizeChecking(false);
            })
            .catch((cause: unknown) => {
              if (sizeEstimateRequestId.current !== estimateRequestId) return;
              console.warn('Could not estimate the update download size.', cause);
              setEstimatedSizeBytes(null);
              setSizeChecking(false);
            });
        }
      } else {
        sizeEstimateRequestId.current += 1;
        setEstimatedSizeBytes(null);
        setSizeChecking(false);
        setAvailable(false);
        setTargetManifest(null);
        setStatus('up-to-date');
        if (showResult) setModalVisible(true);
      }
    } catch (cause) {
      setStatus('error');
      setError(cause instanceof Error ? cause.message : 'The update check could not be completed.');
      if (showResult) setModalVisible(true);
    } finally {
      checkingRef.current = false;
    }
  }, [currentVersion]);

  useEffect(() => {
    void checkForUpdate(false);
  }, [checkForUpdate]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (appStateRef.current !== 'active' && nextState === 'active') {
        void checkForUpdate(false);
      }
      appStateRef.current = nextState;
    });
    return () => subscription.remove();
  }, [checkForUpdate]);

  const downloadAndApply = useCallback(async () => {
    if (!available) return;
    setStatus('downloading');
    setError('');
    try {
      const result = await fetchUpdateAsync();
      if (result.isNew) {
        await reloadAsync();
      } else {
        setStatus('up-to-date');
        setAvailable(false);
        setModalVisible(false);
      }
    } catch (cause) {
      setStatus('error');
      setError(cause instanceof Error ? cause.message : 'The update could not be downloaded.');
    }
  }, [available]);

  const targetVersion = getUpdateVersion(targetManifest) ?? getUpdateManifestId(targetManifest);
  const manifestId = getUpdateManifestId(targetManifest ?? manifest);
  const value = useMemo<UpdateContextValue>(
    () => ({
      status,
      available,
      checking: status === 'checking',
      downloading: status === 'downloading',
      currentVersion,
      targetVersion: targetVersion || manifestId || 'Latest',
      updateId: manifestId,
      assetCount: getManifestAssetCount(targetManifest),
      estimatedSizeBytes,
      sizeChecking,
      error,
      modalVisible,
      setModalVisible,
      checkForUpdate,
      downloadAndApply,
    }),
    [available, checkForUpdate, currentVersion, downloadAndApply, error, estimatedSizeBytes, manifestId, modalVisible, sizeChecking, status, targetManifest, targetVersion],
  );

  return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}

export function useUpdates() {
  const context = useContext(UpdateContext);
  if (!context) throw new Error('useUpdates must be used within UpdateProvider');
  return context;
}
