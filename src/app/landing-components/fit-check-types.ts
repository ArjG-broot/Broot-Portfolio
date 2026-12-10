export type FitStatus = "match" | "partial" | "transferable" | "gap";
export type FitReason = "met" | "not_met" | "not_in_notes";
export type FitPriority = "required" | "preferred";

export type FitEvidenceItem = {
  source: string;
  fact: string;
};

export type FitCheckRow = {
  id: number;
  text: string;
  priority: FitPriority;
  group: string;
  status: FitStatus;
  reason: FitReason;
  note: string;
  evidence: FitEvidenceItem[];
};

export type FitCheckReportData = {
  role: string;
  score: number;
  summary: string;
  verified: FitCheckRow[];
  partial: FitCheckRow[];
  related: FitCheckRow[];
  notMet: FitCheckRow[];
  notInNotes: FitCheckRow[];
  extraStrengths: string[];
  clarifications: string[];
};

export type FitCheckRequestBody = {
  requirements: string;
  role: string;
  level: string;
  reqs: Array<{ text: string; priority: FitPriority; group: string }>;
};
