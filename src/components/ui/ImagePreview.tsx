import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Modal, Pressable, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import Text from '@/components/ui/Text';

// One full-screen image preview for the whole app: the picture fitted to the screen, its caption,
// "2 / 5", Previous / Next buttons (or swipe), and Close. Opens at `index`; `index` null closes it.

export interface PreviewImage {
	url: string;
	label?: string;
}

export default function ImagePreview({ images, index, onClose }: { images: PreviewImage[]; index: number | null; onClose: () => void }) {
	const insets = useSafeAreaInsets();
	const { width, height } = useWindowDimensions();
	const list = useRef<FlatList<PreviewImage>>(null);
	const [at, setAt] = useState(index ?? 0);
	const open = index !== null && images.length > 0;
	// Each time it opens, start on the picture tapped.
	useEffect(() => {
		if (index === null) return;
		const start = Math.min(Math.max(index, 0), Math.max(images.length - 1, 0));
		const t = setTimeout(() => {
			setAt(start);
			list.current?.scrollToOffset({ offset: start * width, animated: false });
		}, 0);
		return () => clearTimeout(t);
	}, [index, images.length, width]);
	const go = (i: number) => {
		if (i < 0 || i >= images.length) return;
		setAt(i);
		list.current?.scrollToOffset({ offset: i * width, animated: true });
	};
	const onSwipe = (e: NativeSyntheticEvent<NativeScrollEvent>) => setAt(Math.round(e.nativeEvent.contentOffset.x / width));
	const many = images.length > 1;
	const current = images[at];
	const navButton = (label: string, Icon: typeof ChevronLeft, target: number, disabled: boolean, iconFirst: boolean) => (
		<Pressable
			onPress={() => go(target)}
			disabled={disabled}
			accessibilityRole="button"
			accessibilityLabel={label}
			hitSlop={8}
			style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)', opacity: disabled ? 0.35 : 1 }}
		>
			{iconFirst ? <Icon size={20} color="#fff" /> : null}
			<Text size={14} weight="semibold" style={{ color: '#fff' }}>
				{label}
			</Text>
			{iconFirst ? null : <Icon size={20} color="#fff" />}
		</Pressable>
	);
	return (
		<Modal visible={open} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent supportedOrientations={['portrait', 'landscape']}>
			<View style={{ flex: 1, backgroundColor: '#000' }}>
				<FlatList
					ref={list}
					data={images}
					horizontal
					pagingEnabled
					showsHorizontalScrollIndicator={false}
					keyExtractor={(p, i) => `${p.url}-${i}`}
					getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
					initialScrollIndex={Math.min(index ?? 0, Math.max(images.length - 1, 0))}
					onMomentumScrollEnd={onSwipe}
					renderItem={({ item }) => <Image source={{ uri: item.url }} style={{ width, height }} contentFit="contain" accessibilityLabel={item.label ?? 'Picture'} />}
				/>
				<View style={{ position: 'absolute', top: insets.top + 8, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
					<Text size={14} numberOfLines={2} style={{ color: '#fff', flex: 1 }}>
						{current?.label ?? ''}
					</Text>
					<Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={{ padding: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)' }}>
						<X size={24} color="#fff" />
					</Pressable>
				</View>
				{many ? (
					<View style={{ position: 'absolute', bottom: insets.bottom + 20, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
						{navButton('Previous', ChevronLeft, at - 1, at === 0, true)}
						<Text size={14} style={{ color: '#fff' }} accessibilityLiveRegion="polite">
							{at + 1} / {images.length}
						</Text>
						{navButton('Next', ChevronRight, at + 1, at === images.length - 1, false)}
					</View>
				) : null}
			</View>
		</Modal>
	);
}
