/**
 * The web app's design tokens (koolboks_sales_crm_web/app/globals.css, DESIGN.md):
 * `:root` for light and `.dark` for dark. Keep these in step with the web.
 */
export const BRAND = {
	orange: '#F57E16',
	orangeHover: '#DC6C0B',
	charcoal: '#050711',
	onOrange: '#FFFFFF',
};

export interface Palette {
	dark: boolean;
	brandOrange: string;
	brandOrangeSoft: string;
	brandOrangeText: string;
	/** Cards, panels, the side nav and header (--accent-white). */
	surface: string;
	/** Page background (--bg-primary / --off-white). */
	background: string;
	/** Borders, dividers (--light-gray). */
	border: string;
	/** Disabled fills, stronger borders (--medium-gray). */
	borderStrong: string;
	textPrimary: string;
	textSecondary: string;
	textTertiary: string;
	/** --primary: the active menu item's fill, primary buttons. */
	primary: string;
	/** Text on --primary. */
	onPrimary: string;
	success: string;
	warning: string;
	error: string;
	statusOn: string;
	statusOnSoft: string;
	statusOnText: string;
	backdrop: string;
	skeleton: string;
}

export const LIGHT: Palette = {
	dark: false,
	brandOrange: BRAND.orange,
	brandOrangeSoft: '#FEF1E6',
	brandOrangeText: '#B85A0A',
	surface: '#FFFFFF',
	background: '#F8F9FA',
	border: '#E9ECEF',
	borderStrong: '#DEE2E6',
	// oklch(0.205 0 0)
	textPrimary: '#171717',
	textSecondary: '#495057',
	textTertiary: '#6C757D',
	primary: '#171717',
	onPrimary: '#FFFFFF',
	success: '#6C8B7D',
	warning: '#FD7E14',
	error: '#DC3545',
	statusOn: '#16A34A',
	statusOnSoft: '#DCFCE7',
	statusOnText: '#15803D',
	backdrop: 'rgba(11, 13, 18, 0.45)',
	skeleton: '#E9ECEF',
};

export const DARK: Palette = {
	dark: true,
	brandOrange: BRAND.orange,
	brandOrangeSoft: 'rgba(245, 126, 22, 0.15)',
	brandOrangeText: '#F57E16',
	surface: '#1E293B',
	background: '#1E293B',
	border: '#334155',
	borderStrong: '#475569',
	// oklch(0.922 0 0)
	textPrimary: '#E5E5E5',
	textSecondary: '#CBD5E1',
	textTertiary: '#94A3B8',
	primary: '#E5E5E5',
	onPrimary: '#000000',
	success: '#6C8B7D',
	warning: '#FD7E14',
	error: '#DC3545',
	statusOn: '#22C55E',
	statusOnSoft: 'rgba(34, 197, 94, 0.15)',
	statusOnText: '#4ADE80',
	backdrop: 'rgba(0, 0, 0, 0.55)',
	skeleton: '#334155',
};

/** --radius */
export const RADIUS = 12;

/** Work Sans everywhere; Montserrat Black only for the wordmark (DESIGN.md §4). */
export const FONT = {
	regular: 'WorkSans_400Regular',
	medium: 'WorkSans_500Medium',
	semibold: 'WorkSans_600SemiBold',
	bold: 'WorkSans_700Bold',
	brand: 'Montserrat_900Black',
};
