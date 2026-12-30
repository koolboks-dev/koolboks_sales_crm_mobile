import * as ImagePicker from 'expo-image-picker';
import { shrinkPhoto, shrinkPhotoWithBase64 } from './shrinkPhoto';

/** A picture taken or picked on the phone, ready to upload. */
export interface PhonePhoto {
	uri: string;
	name: string;
	type: string;
	/** data:image/jpeg;base64,… (a fallback where the web used the camera preview). */
	dataUrl?: string;
}

const toPhoto = (a: ImagePicker.ImagePickerAsset): PhonePhoto => {
	const type = a.mimeType ?? 'image/jpeg';
	const ext = type.split('/')[1] ?? 'jpg';
	return { uri: a.uri, type, name: a.fileName ?? `photo-${Date.now()}.${ext}`, dataUrl: a.base64 ? `data:${type};base64,${a.base64}` : undefined };
};

/**
 * A phone photo made as small as the web makes it before uploading: a camera picture is often
 * 3-5 MB, which on a mobile network can outlast the upload's time limit and look like "no signal".
 * If shrinking isn't possible (an older build), the original is kept.
 */
const shrink = async (a: ImagePicker.ImagePickerAsset, base64: boolean): Promise<PhonePhoto> => {
	const original = toPhoto(a);
	const out = base64 ? await shrinkPhotoWithBase64(a.uri, { width: a.width, height: a.height }) : await shrinkPhoto(a.uri, { width: a.width, height: a.height });
	if (!out) return original;
	const name = original.name.replace(/\.\w+$/, '') + '.jpg';
	const b64 = 'base64' in out ? out.base64 : undefined;
	return { uri: out.uri, type: 'image/jpeg', name, dataUrl: b64 ? `data:image/jpeg;base64,${b64}` : undefined };
};

/** Opens the camera (front for a selfie); null when cancelled or not allowed. */
export async function takePhoto({ selfie = false, base64 = false }: { selfie?: boolean; base64?: boolean } = {}): Promise<PhonePhoto | null | 'denied'> {
	const perm = await ImagePicker.requestCameraPermissionsAsync();
	if (!perm.granted) return 'denied';
	const res = await ImagePicker.launchCameraAsync({
		mediaTypes: ['images'],
		quality: 0.6,
		base64,
		cameraType: selfie ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
	});
	return res.canceled || !res.assets?.[0] ? null : shrink(res.assets[0], base64);
}

/** Picks from the photo library; null when cancelled. */
export async function pickPhoto(): Promise<PhonePhoto | null> {
	const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
	return res.canceled || !res.assets?.[0] ? null : shrink(res.assets[0], false);
}

/** FormData with the photo under `field`, as the API's upload endpoints take it (React Native's file part). */
export const photoForm = (field: string, photo: PhonePhoto, extra: Record<string, string> = {}) => {
	const fd = new FormData();
	fd.append(field, { uri: photo.uri, name: photo.name, type: photo.type } as unknown as Blob);
	Object.entries(extra).forEach(([k, v]) => fd.append(k, v));
	return fd;
};
