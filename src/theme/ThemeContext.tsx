import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { getString, setString, THEME_KEY } from '@/lib/storage';
import { DARK, LIGHT, type Palette } from './tokens';

export type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextValue {
	colors: Palette;
	isDarkMode: boolean;
	mode: ThemeMode;
	setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({ colors: LIGHT, isDarkMode: false, mode: 'system', setMode: () => {} });

/** Light, dark, or the phone's own setting (the web's Theme picker in the profile menu). */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const system = useColorScheme();
	const [mode, setModeState] = useState<ThemeMode>('system');
	useEffect(() => {
		getString(THEME_KEY).then((v) => {
			if (v === 'light' || v === 'dark' || v === 'system') setModeState(v);
		});
	}, []);
	const isDarkMode = mode === 'system' ? system === 'dark' : mode === 'dark';
	const value = useMemo<ThemeContextValue>(
		() => ({
			colors: isDarkMode ? DARK : LIGHT,
			isDarkMode,
			mode,
			setMode: (m) => {
				setModeState(m);
				void setString(THEME_KEY, m);
			},
		}),
		[isDarkMode, mode],
	);
	return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
