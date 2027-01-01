import { Platform } from 'react-native';
import { Redirect } from 'expo-router';

import { HomeDashboard } from '@/components/marketing/HomeDashboard';

export default function Index() {
  if (Platform.OS === 'web') {
    return <HomeDashboard />;
  }
  return <Redirect href="/areas" />;
}
