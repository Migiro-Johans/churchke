export type ContributionRow = {
  key: string;
  fund: string;
  member?: string;
  amount: number;
  channel: string;
  status: string;
  receiptNumber?: string;
};

export type ManualJournalForm = {
  description: string;
  source?: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: number;
  memo?: string;
};
