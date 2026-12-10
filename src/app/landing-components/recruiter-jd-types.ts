import type {
  JdExtractResult,
  JdRequirement,
  JdRequirementGroup,
} from "@/server/recruiter/jd-extract-schema";

export type { JdExtractResult, JdRequirement, JdRequirementGroup };

export type JdExtractApiResponse = {
  extraction: JdExtractResult;
  sourceDocuments: Array<{
    filename: string;
    extension: string;
    charCount: number;
    warnings: string[];
  }>;
  warnings: string[];
};

export type JdExtractEditableState = JdExtractResult & {
  _meta?: {
    warnings: string[];
    sourceDocuments: JdExtractApiResponse["sourceDocuments"];
  };
};