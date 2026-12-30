import { baseApi } from './baseApi';
import type { PreviousAssessment } from './creditAssessmentsApi';

/**
 * Verification steps (API prospects.workflow.js): submitted → under review →
 * correction required ⇄ resubmitted → documents verified → (Angaza confirmed)
 * → verification complete → converted; or rejected.
 */
export type ProspectStatus =
  | 'pending_review'
  | 'under_review'
  | 'needs_revision'
  | 'resubmitted'
  | 'documentation_verified'
  | 'approved'
  | 'rejected'
  | 'converted';

export type AngazaStatus = 'not_checked' | 'registered' | 'not_registered';

export interface PersonRef {
  id: string;
  name: string;
}

export interface ProspectDocument {
  id?: string;
  /** The older KYC photos (id_card, …), a prospect form question ("kyc.paf", "salesOrder.…"), or "correction" (sent back for a correction request). */
  type: string;
  title?: string;
  url: string;
  name?: string;
  verified?: boolean;
  uploadedAt?: string;
  /** Replaced by a newer file in a resubmission (kept for the history). */
  supersededAt?: string;
  /** A file the agent sent back for this correction request (type "correction"). */
  correctionId?: string;
}

export interface ProspectQuestions {
  businessType?: string;
  dailyRefrigerationNeed?: string;
  currentPowerSource?: string;
  dailyEnergySpend?: string;
  preferredPaymentPlan?: string;
  capacityNeeded?: string;
  notes?: string;
  /** The Outright & Flex Sales Request form's answers, by question key. */
  salesOrder?: Record<string, string>;
  /** The Customer Product Registration & KYC form's answers, by question key. */
  kyc?: Record<string, string>;
}

export interface Prospect {
  id: string;
  companyId: string;
  /** On the list: Credit assessed this person before (same phone or email). */
  credit?: { assessedBefore: number; rejectedBefore: number; lastNumber: string | null } | null;
  submittedById?: string;
  assignedToId?: string;
  customerName: string;
  phone: string;
  contactPerson?: string | null;
  email?: string | null;
  address?: string | null;
  businessType?: string | null;
  categoryId?: string | null;
  categoryOther?: string | null;
  productLineId?: string | null;
  regionId?: string | null;
  businessUnitId?: string | null;
  businessUnitName?: string | null;
  lat?: number | null;
  lng?: number | null;
  status: ProspectStatus;
  questions?: ProspectQuestions | null;
  documents?: ProspectDocument[] | null;
  reviewNotes?: string | null;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  convertedCustomerId?: string | null;
  clientRef?: string | null;
  createdAt: string;
  updatedAt: string;
  submitter?: {
    id: string;
    name: string;
    email?: string;
    position?: string;
    phoneNumber?: string;
    /** The agent's own business unit (where they work), to know who to call. */
    businessUnit?: string;
  } | null;
  reviewer?: {
    id: string;
    name: string;
    email?: string;
    position?: string;
  } | null;
  statusLabel?: string;
  documentsVerifiedBy?: PersonRef | null;
  documentsVerifiedAt?: string | null;
  /** prospectStatus: Angaza's decision on the PP… (APPROVED, REJECTED, APPROVAL_UNNECESSARY, or pending), checked every 10 minutes. */
  angaza?: { status: AngazaStatus; reference: string | null; notes: string | null; checkedBy: PersonRef | null; checkedAt: string | null; prospectStatus?: string | null };
  /** Where it came from: the CRM's prospect form, or the marketplace's KoolSpace onboarding form ("KoolSpace" badge). */
  source?: 'crm' | 'koolspace';
  koolspace?: KoolspaceOnboarding | null;
  /** The CRM customer (lead) it was counted as. */
  customerId?: string | null;
  /** A KoolSpace prospect's deal once it's verified (Sales Order and on); on the single prospect only. */
  koolspaceDeal?: { id: string; code: string; stage: string; stageLabel: string; status: string; statusLabel: string } | null;
  completedBy?: PersonRef | null;
  completedAt?: string | null;
  /** A KoolSpace prospect sent to Credit after verification (Credit's decision is on its deal). */
  creditSentAt?: string | null;
  creditSentBy?: PersonRef | null;
  creditNote?: string | null;
  resubmittedAt?: string | null;
  resubmissionCount?: number;
  rejectionReason?: string | null;
  openCorrections?: number;
  /** The Sales Support officer the Team Lead gave it to (null = waiting to be assigned). */
  assignedTo?: PersonRef | null;
  assignedBy?: PersonRef | null;
  assignedAt?: string | null;
}

/** Someone on the Sales Support team, with how many open prospects they have now. */
export interface SupportOfficer {
  id: string;
  name: string;
  open: number;
  isLead: boolean;
}

export interface ProspectEvent {
  id: string;
  kind: string;
  fromStatus: string | null;
  toStatus: string | null;
  note: string | null;
  actor: PersonRef | null;
  at: string;
}

export interface ProspectCorrection {
  id: string;
  documentType: string | null;
  issue: string;
  requestedBy: PersonRef | null;
  requestedAt: string;
  resolvedBy: PersonRef | null;
  resolvedAt: string | null;
  response: string | null;
}

export interface ProspectReport {
  period: { from: string; to: string };
  pipeline: { awaitingReview: number; underReview: number; correctionRequired: number; resubmitted: number; awaitingAngaza: number; readyToComplete: number };
  activity: {
    submitted: number;
    reviewsStarted: number;
    correctionsRequested: number;
    resubmissions: number;
    documentsVerified: number;
    angazaConfirmed: number;
    angazaNotRegistered: number;
    completed: number;
    rejected: number;
    converted: number;
  };
  timing: { avgTurnaroundHours: number | null; avgReviewHours: number | null };
  perAgent: {
    agent: PersonRef;
    submitted: number;
    perActiveDay: number;
    documentsVerified: number;
    completed: number;
    awaitingCorrection: number;
    rejected: number;
    resubmissions: number;
  }[];
  /** Each Sales Support officer in the period (and what's on their desk now). */
  perOfficer: {
    officer: PersonRef;
    assigned: number;
    worked: number;
    reviewsStarted: number;
    correctionsRequested: number;
    documentsVerified: number;
    angazaChecks: number;
    completed: number;
    rejected: number;
    converted: number;
    activeDays: number;
    open: number;
    avgTurnaroundHours: number | null;
  }[];
  daily: { day: string; submitted: number }[];
  openIssues: { id: string; prospectId: string; customerName: string; agent: PersonRef; documentType: string | null; issue: string; requestedAt: string; ageDays: number }[];
  rejectionReasons: { reason: string; n: number }[];
  correctionsByDocument: { document: string; n: number }[];
}

export interface ProspectStats {
  total: number;
  pendingReview: number;
  underReview?: number;
  resubmitted?: number;
  awaitingAngaza?: number;
  documentationVerified: number;
  approved: number;
  needsRevision: number;
  rejected: number;
  converted: number;
  /** Open prospects waiting for the Team Lead to assign them. */
  unassigned?: number;
}

/** A KoolSpace prospect's onboarding details from the marketplace (no ID or account numbers). */
export interface KoolspaceOnboarding {
  applicationId: string;
  status: string;
  statusLabel: string;
  submittedAt: string | null;
  interestReference: string | null;
  businessModel: 'full_package' | 'stock_and_own' | 'flex_and_own' | 'stock_now' | null;
  businessModelLabel: string | null;
  freezerSize: string | null;
  businessName: string | null;
  location: string | null;
  businessType: string | null;
  businessUnit: string | null;
  yearsInOperation: number | null;
  averageWeeklySpend: number | null;
  declaredWeeklyValue: number | null;
  powerBackup: string | null;
  identityGiven: boolean;
  bankAccountGiven: boolean;
  bankName: string | null;
  agreementSigned: boolean;
  agreementVerified: boolean;
  agentResponsible: string | null;
}

export interface ProspectListArgs {
  search?: string;
  status?: ProspectStatus;
  submittedById?: string;
  assignedToId?: string;
  /** The Team Lead's queue, or the caller's own work. */
  assignment?: 'unassigned' | 'mine';
  /** KoolSpace onboarding prospects, or the CRM's own. */
  source?: 'crm' | 'koolspace';
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface CreateProspectInput {
  customerName: string;
  phone: string;
  contactPerson?: string | null;
  email?: string | null;
  address?: string | null;
  businessType?: string | null;
  categoryId?: string | null;
  categoryOther?: string | null;
  productLineId?: string | null;
  regionId?: string | null;
  businessUnitId?: string | null;
  lat?: number | null;
  lng?: number | null;
  status?: ProspectStatus;
  questions?: ProspectQuestions;
  documents?: ProspectDocument[];
  clientRef?: string;
}

export interface UpdateProspectStatusInput {
  status: ProspectStatus;
  reviewNotes?: string;
  documents?: ProspectDocument[];
}

export const prospectsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProspectStats: builder.query<{ data: ProspectStats }, void>({
      query: () => '/api/v1/prospects/stats',
      providesTags: [{ type: 'Prospects', id: 'STATS' }],
    }),

    getProspects: builder.query<{ data: Prospect[]; pagination: { total: number; page: number; limit: number; pages: number } }, ProspectListArgs | void>({
      query: (params) => ({
        url: '/api/v1/prospects',
        params: params || {},
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.data.map(({ id }) => ({ type: 'Prospects' as const, id })),
              { type: 'Prospects', id: 'LIST' },
            ]
          : [{ type: 'Prospects', id: 'LIST' }],
    }),

    /** Credit's earlier assessments of this prospect's person (phone or email). */
    getProspectCreditHistory: builder.query<PreviousAssessment[], string>({
      query: (id) => `/api/v1/prospects/${id}/credit-history`,
      transformResponse: (r: { data: PreviousAssessment[] }) => r.data,
      providesTags: (_res, _err, id) => [{ type: 'Prospects', id }],
    }),

    /** The same, by phone or email, while a prospect is being added. */
    getCreditHistoryByContact: builder.query<PreviousAssessment[], { phone?: string; email?: string }>({
      query: ({ phone, email }) => `/api/v1/prospects/credit-history?${new URLSearchParams(Object.entries({ phone, email }).filter(([, v]) => v) as [string, string][]).toString()}`,
      transformResponse: (r: { data: PreviousAssessment[] }) => r.data,
    }),

    getProspectById: builder.query<{ data: Prospect }, string>({
      query: (id) => `/api/v1/prospects/${id}`,
      providesTags: (_res, _err, id) => [{ type: 'Prospects', id }],
    }),

    createProspect: builder.mutation<{ data: Prospect }, CreateProspectInput>({
      query: (body) => ({
        url: '/api/v1/prospects',
        method: 'POST',
        body,
      }),
      invalidatesTags: [
        { type: 'Prospects', id: 'LIST' },
        { type: 'Prospects', id: 'STATS' },
      ],
    }),

    updateProspectStatus: builder.mutation<{ data: Prospect }, { id: string; body: UpdateProspectStatusInput }>({
      query: ({ id, body }) => ({
        url: `/api/v1/prospects/${id}/status`,
        method: 'PATCH',
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Prospects', id },
        { type: 'Prospects', id: 'LIST' },
        { type: 'Prospects', id: 'STATS' },
      ],
    }),

    convertProspect: builder.mutation<{ data: { prospect: Prospect; customerId: string } }, string>({
      query: (id) => ({
        url: `/api/v1/prospects/${id}/convert`,
        method: 'POST',
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: 'Prospects', id },
        { type: 'Prospects', id: 'LIST' },
        { type: 'Prospects', id: 'STATS' },
      ],
    }),

    getProspectHistory: builder.query<{ data: { events: ProspectEvent[]; corrections: ProspectCorrection[] } }, string>({
      query: (id) => `/api/v1/prospects/${id}/history`,
      providesTags: (_res, _err, id) => [{ type: 'Prospects', id }],
    }),

    getProspectReport: builder.query<{ data: ProspectReport }, { from: string; to: string; submittedById?: string }>({
      query: (params) => ({ url: '/api/v1/prospects/report', params }),
      providesTags: [{ type: 'Prospects', id: 'LIST' }],
    }),

    /** One verification step: review | corrections | resubmit | verify-documents | angaza | angaza-create | complete | reject. */
    prospectStep: builder.mutation<
      { data: Prospect },
      | { id: string; step: 'review' }
      | { id: string; step: 'corrections'; body: { issues: { documentType?: string | null; issue: string }[]; note?: string } }
      | { id: string; step: 'resubmit'; body: { note?: string; documents?: ProspectDocument[]; answers?: { correctionId: string; response: string }[] } }
      | { id: string; step: 'verify-documents' | 'complete'; body?: { note?: string; documents?: ProspectDocument[] } }
      | { id: string; step: 'angaza'; body: { registered: boolean; reference?: string; notes?: string } }
      | { id: string; step: 'angaza-create'; body: { responsibleUserQid: string; pricingGroupQid: string; name?: string; phone?: string } }
      | { id: string; step: 'reject'; body: { reason: string } }
      | { id: string; step: 'send-to-credit'; body: { note?: string } }
      | { id: string; step: 'credit-decision'; body: { decision: 'approved' | 'rejected'; note?: string } }
    >({
      query: (a) => ({ url: `/api/v1/prospects/${a.id}/${a.step}`, method: 'POST', body: 'body' in a ? a.body ?? {} : {} }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Prospects', id },
        { type: 'Prospects', id: 'LIST' },
        { type: 'Prospects', id: 'STATS' },
      ],
    }),

    /** The Sales Support team to assign to, and whether the caller may assign (the Team Lead). */
    /** The agent's customer pipeline: their own, the team's ('team') or one person's. */
    getProspectPipeline: builder.query<ProspectPipeline, PipelineArgs>({
      query: ({ who, stage, search, page, limit }) => {
        const q = new URLSearchParams();
        if (who) q.set('who', who);
        if (stage) q.set('stage', stage);
        if (search) q.set('search', search);
        if (page) q.set('page', String(page));
        if (limit) q.set('limit', String(limit));
        const s = q.toString();
        return `/api/v1/prospects/pipeline${s ? `?${s}` : ''}`;
      },
      providesTags: [{ type: 'Prospects', id: 'PIPELINE' }],
    }),

    /** The agent who submitted it adds to or changes its notes for Sales Support ('' clears them). */
    updateProspectNotes: builder.mutation<{ data: Prospect }, { id: string; notes: string }>({
      query: ({ id, notes }) => ({ url: `/api/v1/prospects/${id}/notes`, method: 'PATCH', body: { notes } }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Prospects', id },
        { type: 'Prospects', id: 'LIST' },
      ],
    }),

    getSupportOfficers: builder.query<{ data: SupportOfficer[]; canAssign: boolean }, void>({
      query: () => '/api/v1/prospects/officers',
      providesTags: [{ type: 'Prospects', id: 'OFFICERS' }],
    }),

    /** The Team Lead gives a prospect to an officer (null takes it back). */
    assignProspect: builder.mutation<{ data: Prospect }, { id: string; assigneeId: string | null }>({
      query: ({ id, assigneeId }) => ({ url: `/api/v1/prospects/${id}/assign`, method: 'POST', body: { assigneeId } }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: 'Prospects', id },
        { type: 'Prospects', id: 'LIST' },
        { type: 'Prospects', id: 'STATS' },
        { type: 'Prospects', id: 'OFFICERS' },
      ],
    }),

    uploadProspectDocument: builder.mutation<{ data: { url: string; name: string; size: number } }, FormData>({
      query: (formData) => ({
        url: '/api/v1/prospects/upload-document',
        method: 'POST',
        body: formData,
      }),
    }),
  }),
});

export const {
  useGetProspectCreditHistoryQuery,
  useGetCreditHistoryByContactQuery,
  useGetProspectStatsQuery,
  useGetProspectsQuery,
  useGetProspectByIdQuery,
  useCreateProspectMutation,
  useUpdateProspectStatusMutation,
  useConvertProspectMutation,
  useUploadProspectDocumentMutation,
  useGetProspectHistoryQuery,
  useGetProspectReportQuery,
  useProspectStepMutation,
  useGetSupportOfficersQuery,
  useGetProspectPipelineQuery,
  useAssignProspectMutation,
  useUpdateProspectNotesMutation,
} = prospectsApi;

// ------------------------------------------------------------ the pipeline

export type PipelineStage = 'verification' | 'correction' | 'approved' | 'customer' | 'rejected';

export interface PipelineArgs {
  /** undefined: my own; 'team': everyone I can see; or one staff id. */
  who?: string;
  stage?: PipelineStage;
  search?: string;
  page?: number;
  limit?: number;
}

/** The plan from the prospect forms. Deposit and instalment are worked out from the answers. */
export interface PipelinePlan {
  orderType: string | null;
  product: string | null;
  quantity: number | null;
  amount: number | null;
  paymentPlan: string | null;
  depositPercent: number | null;
  deposit: number | null;
  subscriptionDuration: string | null;
  months: number | null;
  interval: string | null;
  monthlyInstalment: number | null;
}

export interface PipelineRow {
  id: string;
  customerName: string;
  phone: string;
  agent: { id: string; name: string };
  status: ProspectStatus;
  stage: PipelineStage;
  stageLabel: string;
  submittedAt: string;
  verifiedAt: string | null;
  convertedAt: string | null;
  customerId: string | null;
  plan: PipelinePlan;
  /** Payments the CRM records for the customer (customers only). */
  payments: { count: number; total: number; lastPaidOn: string | null } | null;
  /** Amount less payments recorded (customers only). */
  balance: number | null;
}

export interface ProspectPipeline {
  data: PipelineRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
  stages: Record<PipelineStage, number> & { total: number };
  totals: { customers: number; amountWon: number; collected: number };
  /** The people whose pipeline I may open (managers). */
  people: { id: string; name: string }[];
  /** A company-wide viewer: may open anyone's. */
  everyone: boolean;
}
