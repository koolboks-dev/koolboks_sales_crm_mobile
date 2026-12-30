import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold, WorkSans_700Bold } from '@expo-google-fonts/work-sans';
import { Montserrat_900Black } from '@expo-google-fonts/montserrat';
import { store } from '@/store/store';
import { ThemeProvider, useTheme } from '@/theme/ThemeContext';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { PrivilegeProvider } from '@/contexts/PrivilegeContext';
import { ToastHost } from '@/lib/toast';
// The After Sales trip location task: defined at load (the phone may start the app in the background for it).
import '@/lib/tripTracking';

SplashScreen.preventAutoHideAsync();

/** The splash stays until the fonts are in and the saved session has been read. */
function Root() {
	const { isDarkMode, colors } = useTheme();
	const { ready } = useAuth();
	const [fontsLoaded] = useFonts({ WorkSans_400Regular, WorkSans_500Medium, WorkSans_600SemiBold, WorkSans_700Bold, Montserrat_900Black });
	const loaded = fontsLoaded && ready;
	useEffect(() => {
		if (loaded) void SplashScreen.hideAsync();
	}, [loaded]);
	if (!loaded) return null;
	return (
		<>
			<StatusBar style={isDarkMode ? 'light' : 'dark'} />
			<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
			<ToastHost />
		</>
	);
}

export default function RootLayout() {
	return (
		<Provider store={store}>
			<SafeAreaProvider>
				<ThemeProvider>
					<AuthProvider>
						<PrivilegeProvider>
							<Root />
						</PrivilegeProvider>
					</AuthProvider>
				</ThemeProvider>
			</SafeAreaProvider>
		</Provider>
	);
}
