import { baseApi } from './baseApi';

// KoolPilot in Sales (the header's bot), /api/v1/koolpilot on the API
// (src/modules/koolpilot): a chat on Groq that answers from the CRM's own
// numbers, as the person asking (their scope), and can draw charts.

export interface PilotChart {
	type: 'bar' | 'line' | 'pie' | 'doughnut';
	title: string;
	labels: string[];
	datasets: { label: string; data: number[] }[];
	unit: string | null;
	/** One goal for every label: a dashed line (bar and line charts). */
	target?: number;
	/** Draw the average of the first series as a dotted line. */
	average?: boolean;
}
export interface PilotMessage {
	role: 'user' | 'assistant';
	content: string;
}
/** Someone to tag with @ (only people the asker can see). */
export interface PilotPerson {
	staffId: string;
	name: string;
	position: string;
	region: string | null;
	businessUnit: string | null;
}
export interface PilotMention {
	staffId: string;
	name: string;
}
export interface PilotAnswer {
	/** Markdown. */
	reply: string;
	charts: PilotChart[];
	/** The CRM tools it used, in order. */
	tools: string[];
	model: string;
}

export const koolpilotApi = baseApi.injectEndpoints({
	endpoints: (build) => ({
		getKoolpilotSalesConfig: build.query<{ data: { configured: boolean; provider: string; model: string; label: string } }, void>({
			query: () => ({ url: '/api/v1/koolpilot/config' }),
		}),
		askKoolpilot: build.mutation<{ data: PilotAnswer }, { messages: PilotMessage[]; mentions?: PilotMention[] }>({
			query: (body) => ({ url: '/api/v1/koolpilot/chat', method: 'POST', body }),
		}),
		/** People to tag after @, by name. */
		getKoolpilotPeople: build.query<{ data: PilotPerson[] }, string>({
			query: (search) => ({ url: '/api/v1/koolpilot/people', params: search ? { search } : undefined }),
			keepUnusedDataFor: 120,
		}),
		/** Voice input: the recording → its text (Groq Whisper). */
		transcribeKoolpilot: build.mutation<{ data: { text: string } }, FormData>({
			query: (body) => ({ url: '/api/v1/koolpilot/transcribe', method: 'POST', body }),
		}),
	}),
});

export const { useGetKoolpilotSalesConfigQuery, useAskKoolpilotMutation, useGetKoolpilotPeopleQuery, useTranscribeKoolpilotMutation } = koolpilotApi;
