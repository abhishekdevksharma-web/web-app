import { ActivityIndicator, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';

export default function AuthLoadingScreen() {
  const accent = useCSSVariable('--color-app-accent');
  return (
    <View className="flex-1 items-center justify-center bg-app-bg">
      <ActivityIndicator color={typeof accent === 'string' ? accent : '#f5b800'} />
      <Text className="mt-3 text-xs font-semibold text-app-muted">Connecting to BGE Arena…</Text>
    </View>
  );
}
