import React from 'react';
import { View } from 'react-native';
import type { IllustrationProps } from '@/components/illustrations/Illustration';
import { EngineerNotesEmptyIllustration, OtherVisitsEmptyIllustration, RmcCommentEmptyIllustration } from '@/components/illustrations/aftersalesIllustrations';
import Text from '@/components/ui/Text';

/** Which picture: a speech bubble (a comment), a notepad (a note), a map pin (visits). */
export type EmptyNoteKind = 'comment' | 'note' | 'visits';

const PICTURE: Record<EmptyNoteKind, React.FC<IllustrationProps>> = {
	comment: RmcCommentEmptyIllustration,
	note: EngineerNotesEmptyIllustration,
	visits: OtherVisitsEmptyIllustration,
};

/** The web's EmptyNote in a card: nothing written yet (no RMC comment, no engineer note, no other visits), its illustration above the line. */
export default function EmptyNote({ kind, children }: { kind: EmptyNoteKind; children: React.ReactNode }) {
	const Picture = PICTURE[kind];
	return (
		<View style={{ alignItems: 'center', gap: 4, paddingVertical: 8 }}>
			<Picture size={128} />
			<Text tone="tertiary" size={13} style={{ textAlign: 'center', maxWidth: 360 }}>
				{children}
			</Text>
		</View>
	);
}
