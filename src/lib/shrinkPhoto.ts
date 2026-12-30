import { requireOptionalNativeModule } from 'expo';

// The web's compressImage on the phone: at most 1600 px on the long side, JPEG at 0.82, so a photo
// is a few hundred KB, not the camera's several MB. It needs expo-image-manipulator in the app's
// build; an older build without it keeps the photo as it is (nothing breaks, it's just bigger).

type Manipulator = typeof import('expo-image-manipulator');

const MAX_DIMENSION = 1600;
const QUALITY = 0.82;

let loaded: Manipulator | null | undefined;
const manipulator = (): Manipulator | null => {
	if (loaded === undefined) {
		try {
			// Only when the native part is in this build (importing it otherwise throws).
			// eslint-disable-next-line @typescript-eslint/no-require-imports
			loaded = requireOptionalNativeModule('ExpoImageManipulator') ? (require('expo-image-manipulator') as Manipulator) : null;
		} catch {
			loaded = null;
		}
	}
	return loaded;
};

/** A smaller JPEG copy of the photo, or null when it can't be made (then use the original). */
export async function shrinkPhoto(uri: string, size?: { width?: number; height?: number }): Promise<{ uri: string } | null> {
	const m = manipulator();
	if (!m) return null;
	try {
		let { width = 0, height = 0 } = size ?? {};
		if (!width || !height) {
			const probe = await m.ImageManipulator.manipulate(uri).renderAsync();
			width = probe.width;
			height = probe.height;
		}
		const ctx = m.ImageManipulator.manipulate(uri);
		if (Math.max(width, height) > MAX_DIMENSION) ctx.resize(width >= height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION });
		const out = await (await ctx.renderAsync()).saveAsync({ compress: QUALITY, format: m.SaveFormat.JPEG });
		return { uri: out.uri };
	} catch {
		return null;
	}
}

/** The same, with the picture as base64 too (for screens that send it inline). */
export async function shrinkPhotoWithBase64(uri: string, size: { width: number; height: number }): Promise<{ uri: string; base64?: string } | null> {
	const m = manipulator();
	if (!m) return null;
	try {
		const ctx = m.ImageManipulator.manipulate(uri);
		if (Math.max(size.width, size.height) > MAX_DIMENSION) ctx.resize(size.width >= size.height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION });
		const out = await (await ctx.renderAsync()).saveAsync({ compress: QUALITY, format: m.SaveFormat.JPEG, base64: true });
		return { uri: out.uri, base64: out.base64 };
	} catch {
		return null;
	}
}
