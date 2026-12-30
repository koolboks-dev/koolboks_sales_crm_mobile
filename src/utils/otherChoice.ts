// "Other" in a picker always comes with a typed answer: what it actually is.
// The API applies the same rule to customer categories (checkCategoryOther).

/** A list item meaning "something else": code OTHER, or a name starting with "Other". */
export const isOtherChoice = (item?: { code?: string | null; name?: string | null } | string | null) => {
	if (!item) return false;
	if (typeof item === 'string') return /^other\b/i.test(item.trim());
	return (item.code ?? '').toUpperCase() === 'OTHER' || /^other\b/i.test((item.name ?? '').trim());
};

export const OTHER_DETAIL_MAX = 120;
