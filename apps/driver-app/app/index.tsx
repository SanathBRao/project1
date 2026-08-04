// app/index.tsx — redirect to correct group based on auth state
import { Redirect } from 'expo-router';
import { View, ActivityIndicator } from 'react-native';
import { useAppStore } from '../src/store';
import { Colors } from '../src/constants';

export default function Index() {
  const token = useAppStore((s) => s.token);
  const isLoading = useAppStore((s) => s.isLoading);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.green} />
      </View>
    );
  }

  return <Redirect href={token ? '/(main)/' : '/(auth)/login'} />;
}
