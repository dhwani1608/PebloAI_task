import { z } from "zod";

export const IngestResponseSchema = z.object({
  source_id: z.string(),
  filename: z.string(),
  total_chunks: z.number(),
  processing_ms: z.number(),
});

export const GenerateQuizRequestSchema = z.object({
  source_id: z.string(),
  limit_per_chunk: z.number().default(3),
});

export const SubmitAnswerRequestSchema = z.object({
  student_id: z.string(),
  question_id: z.string(),
  selected_answer: z.string(),
});
