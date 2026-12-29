import type { PropsWithChildren } from 'react';

const webUpdateState = {
  status: 'up-to-date' as const,
  available: false,
  checking: false,
  downloading: false,
  currentVersion: 'Web',
  targetVersion: 'Web',
  updateId: '',
  assetCount: 0,
  estimatedSizeBytes: null,
  sizeChecking: false,
  error: '',
  modalVisible: false,
  setModalVisible: (_visible: boolean) => {},
  checkForUpdate: async (_showResult?: boolean) => {},
  downloadAndApply: async () => {},
};

export function UpdateProvider({ children }: PropsWithChildren) {
  return children;
}

export function useUpdates() {
  return webUpdateState;
}
