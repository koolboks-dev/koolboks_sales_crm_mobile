import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image } from 'expo-image';
import ImagePreview from '@/components/ui/ImagePreview';

// The web's components/features/activity/PhotoGallery.tsx.

export interface GalleryPhoto {
	url: string;
	label: string;
}

/** A log's photos in order: check-in, report, check-out, then the customer's own. */
export const activityPhotos = (a: { checkInPhotoUrl?: string | null; photoUrls?: string[]; photoUrl?: string | null; checkOutPhotoUrl?: string | null; customer?: { photoUrls?: string[] } | null }): GalleryPhoto[] => {
	const own = a.photoUrls?.length ? a.photoUrls : a.photoUrl ? [a.photoUrl] : [];
	const customer = (a.customer?.photoUrls ?? []).filter((url) => !own.includes(url));
	return [
		...(a.checkInPhotoUrl ? [{ url: a.checkInPhotoUrl, label: 'Check-in photo' }] : []),
		...own.map((url, i) => ({ url, label: own.length > 1 ? `Report photo ${i + 1}` : 'Report photo' })),
		...(a.checkOutPhotoUrl ? [{ url: a.checkOutPhotoUrl, label: 'Check-out photo' }] : []),
		...customer.map((url, i) => ({ url, label: customer.length > 1 ? `Customer photo ${i + 1}` : 'Customer photo' })),
	];
};

/** Thumbnails; a tap opens the photo full screen, with Previous / Next (or swipe) for the others. */
export default function PhotoGallery({ photos, size = 56 }: { photos: GalleryPhoto[]; size?: number }) {
	const [open, setOpen] = useState<number | null>(null);
	if (!photos.length) return null;
	return (
		<>
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
				{photos.map((p, i) => (
					<Pressable key={`${p.url}-${i}`} onPress={() => setOpen(i)} accessibilityRole="imagebutton" accessibilityLabel={p.label}>
						<Image source={{ uri: p.url }} style={{ width: size, height: size, borderRadius: 8 }} contentFit="cover" />
					</Pressable>
				))}
			</View>
			<ImagePreview images={photos} index={open} onClose={() => setOpen(null)} />
		</>
	);
}
