import { useNavigation, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * Android system back should pop the navigator stack instead of leaving the app
 * when there is a previous screen (Expo Go predictive-back workaround).
 */
export function useAndroidBackNavigation() {
  const router = useRouter();
  const navigation = useNavigation();

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const onHardwareBack = () => {
      if (router.canGoBack()) {
        router.back();
        return true;
      }

      // Fall back to React Navigation parent / nested stacks
      if (navigation.canGoBack()) {
        navigation.goBack();
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => subscription.remove();
  }, [router, navigation]);
}
