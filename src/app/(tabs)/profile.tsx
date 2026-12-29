import { useCallback, useRef } from 'react';
import { Text, View } from 'react-native';
import { TabHeader, Page } from '../../components/ui';
import { ProfileSettings } from '../../components/profile-settings';
import Constants from 'expo-constants';
import { UpdateTopButton } from '../../components/update-manager';

export default function ProfileScreen() {
  const appVersion =
    Constants.nativeAppVersion ||
    Constants.expoConfig?.version ||
    '1.0.0';
  const refreshTeamRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const registerTeamRefresh = useCallback((refresh: () => Promise<void>) => {
    refreshTeamRef.current = refresh;
  }, []);
  const refreshProfile = useCallback(() => refreshTeamRef.current(), []);

  return (
    <Page
      keyboardDismissMode="none"
      keyboardShouldPersistTaps="handled"
      onRefresh={refreshProfile}
    >
      <TabHeader title="Profile" icon="account-circle-outline" rightAction={<UpdateTopButton />} />
      <ProfileSettings onRefreshReady={registerTeamRefresh} />
      <View className="mt-4 items-center border-t border-app-hairline pt-4">
        <Text className="text-[10px] font-semibold text-app-muted">BGE Arena Player · v{appVersion}</Text>
      </View>
    </Page>
  );
}
