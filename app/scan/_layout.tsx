import { Stack } from 'expo-router';

export default function ScanLayout() {
  return (
    <Stack
      screenOptions={{
        headerTintColor: '#191C1E',
        headerStyle: {
          backgroundColor: '#FFFFFF',
        },
        headerShadowVisible: false,
        headerTitleStyle: {
          color: '#191C1E',
          fontFamily: 'IBMPlexSans_700Bold',
          fontSize: 18,
        },
        contentStyle: {
          backgroundColor: '#F2F4F6',
        },
      }}>
      <Stack.Screen
        name="result"
        options={{
          title: 'Product found',
          headerStyle: {
            backgroundColor: '#FFFFFF',
          },
        }}
      />
      <Stack.Screen name="in-catalog" options={{ title: 'Product found' }} />
      <Stack.Screen name="scanned" options={{ headerShown: false }} />
      <Stack.Screen
        name="not-found"
        options={{
          title: 'No match',
          headerTitleStyle: {
            color: '#00244C',
            fontFamily: 'IBMPlexSans_700Bold',
            fontSize: 18,
          },
        }}
      />
    </Stack>
  );
}
