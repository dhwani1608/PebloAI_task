import { Router } from "express";
import multer from "multer";
import { parseUpload } from "./services/pdf_ingestion";
import { repository } from "./services/repository";
import { generateQuestionsForChunk } from "./services/quiz_generation";
import { GenerateQuizRequestSchema, SubmitAnswerRequestSchema } from "./models/schemas";

const router = Router();
const upload = multer({ dest: "uploads/" });

import { Request, Response } from "express";

router.post("/ingest", upload.single("file"), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }
    const document = await parseUpload(req.file);
    await repository.saveIngestion(document);

    res.json({
      source_id: document.source_id,
      filename: document.filename,
      total_chunks: document.chunks.length,
      processing_ms: document.processing_ms,
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

router.delete("/sources/:source_id", async (req: Request<{ source_id: string }>, res: Response) => {
  try {
    const sourceId = req.params.source_id;
    await repository.deleteSource(sourceId);
    res.json({ message: "Source deleted" });
  } catch (error: any) {
    res.status(404).json({ error: "Source not found" });
  }
});

router.post("/generate-quiz", async (req: Request, res: Response) => {
  try {
    const data = GenerateQuizRequestSchema.parse(req.body);
    const sourceDb = await repository.dashboard();
    const source = sourceDb.sources.find((s: any) => s.id === data.source_id);
    if (!source) throw new Error("Source not found");

    const chunks = await repository.getChunks(data.source_id);
    let totalQuestions = 0;

    for (const chunk of chunks) {
      const dbSource = chunk.source;
      const questions = await generateQuestionsForChunk(
        { id: chunk.id, text: chunk.text },
        dbSource.topic || "General",
        dbSource.subject || "General",
        null, // Grade handling
        data.limit_per_chunk
      );
      if (questions && questions.length > 0) {
         await repository.saveQuestions(chunk.id, data.source_id, questions);
         totalQuestions += questions.length;
      }
    }

    res.json({ message: `Generated ${totalQuestions} questions` });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get("/quiz", async (req: Request, res: Response) => {
  try {
    const topic = req.query.topic as string;
    const difficulty = req.query.difficulty as string;
    const studentId = req.query.student_id as string;
    const subject = req.query.subject as string;
    const limit = parseInt(req.query.limit as string) || 6;

    const questions = await repository.getQuestions(topic, difficulty, studentId, limit);
    const recommended = studentId ? await repository.getRecommendedDifficulty(studentId) : "easy";

    res.json({ items: questions, current_recommended: recommended });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post("/submit-answer", async (req: Request, res: Response) => {
  try {
    const data = SubmitAnswerRequestSchema.parse(req.body);
    const response = await repository.submitAnswer(data.student_id, data.question_id, data.selected_answer);
    res.json(response);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

router.get("/dashboard", async (req: Request, res: Response) => {
  try {
    const dashboardStats = await repository.dashboard();
    res.json(dashboardStats);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
