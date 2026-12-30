import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Image } from 'expo-image';
import { Camera, ImagePlus, X } from 'lucide-react-native';
import { pickPhoto, takePhoto, type PhonePhoto } from '@/lib/upload';
import { toastError } from '@/lib/toast';
import { useTheme } from '@/theme/ThemeContext';
import { RADIUS } from '@/theme/tokens';
import Text from './Text';

/**
 * Photos for a report (web: components/ui/PhotoPicker.tsx): take one with the
 * camera or pick from the library, see the thumbnails, remove one.
 */
export default function PhotoPicker({ label = 'Photos', files, onChange, max = 10, required = false, error, cameraOnly = false }: { label?: string; files: PhonePhoto[]; onChange: (f: PhonePhoto[]) => void; max?: number; required?: boolean; error?: string; cameraOnly?: boolean }) {
	const { colors } = useTheme();
	const add = async (from: 'camera' | 'library') => {
		const p = from === 'camera' ? await takePhoto() : await pickPhoto();
		if (p === 'denied') return toastError('Camera access unavailable or denied. Please grant camera permission.');
		if (p) onChange([...files, p].slice(0, max));
	};
	const full = files.length >= max;
	return (
		<View style={{ gap: 8 }}>
			<Text weight="medium" size={13} tone="secondary">
				{label}
				{required ? <Text tone="error"> *</Text> : null}
			</Text>
			{files.length ? (
				<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
					{files.map((f, i) => (
						<View key={f.uri} style={{ width: 84, height: 84, borderRadius: RADIUS, overflow: 'hidden', backgroundColor: colors.background }}>
							<Image source={{ uri: f.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" accessibilityLabel={`${label} ${i + 1}`} />
							<Pressable onPress={() => onChange(files.filter((_, j) => j !== i))} accessibilityRole="button" accessibilityLabel="Remove photo" hitSlop={6} style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
								<X size={14} color="#FFFFFF" />
							</Pressable>
						</View>
					))}
				</ScrollView>
			) : null}
			{!full ? (
				<View style={{ flexDirection: 'row', gap: 8 }}>
					<Pressable onPress={() => void add('camera')} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: RADIUS, borderWidth: 1, borderStyle: 'dashed', borderColor: error ? colors.error : colors.borderStrong }}>
						<Camera size={18} color={colors.textSecondary} />
						<Text size={13} tone="secondary">
							Take photo
						</Text>
					</Pressable>
					{!cameraOnly ? (
						<Pressable onPress={() => void add('library')} accessibilityRole="button" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: RADIUS, borderWidth: 1, borderStyle: 'dashed', borderColor: error ? colors.error : colors.borderStrong }}>
							<ImagePlus size={18} color={colors.textSecondary} />
							<Text size={13} tone="secondary">
								From gallery
							</Text>
						</Pressable>
					) : null}
				</View>
			) : null}
			{error ? (
				<Text tone="error" size={12}>
					{error}
				</Text>
			) : null}
		</View>
	);
}
