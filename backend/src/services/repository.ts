import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { v4 as uuidv4 } from "uuid";
import dotenv from "dotenv";
import { adjustDifficulty } from "./adaptive_engine";

dotenv.config();

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

export class QuizRepository {
  async saveIngestion(document: any) {
    await prisma.source.create({
      data: {
        id: document.source_id,
        filename: document.filename,
        subject: document.subject,
        topic: document.topic,
        total_chunks: document.chunks.length,
        processing_ms: document.processing_ms,
        chunks: {
          create: document.chunks.map((chunk: any) => ({
            id: chunk.id,
            index: chunk.sequence_no,
            text: chunk.text,
          })),
        },
      },
    });
  }

  async deleteSource(sourceId: string) {
    await prisma.source.delete({
      where: { id: sourceId },
    });
  }

  async clearQuestionsForSource(sourceId: string) {
    await prisma.question.deleteMany({
      where: { source_id: sourceId },
    });
  }

  async getChunks(sourceId?: string) {
    return prisma.chunk.findMany({
      where: sourceId ? { source_id: sourceId } : undefined,
      orderBy: { index: "asc" },
      include: { source: true },
    });
  }

  async saveQuestions(chunkId: string, sourceId: string, questions: any[]) {
    const ids: string[] = [];
    for (const q of questions) {
      const qId = `Q_${uuidv4().substring(0, 10).toUpperCase()}`;
      ids.push(qId);
      await prisma.question.create({
        data: {
          id: qId,
          source_chunk_id: chunkId,
          source_id: sourceId,
          question_text: q.question,
          difficulty: q.difficulty,
          options: JSON.stringify(q.options),
          correct_answer: q.answer,
          explanation: q.explanation,
          topic: q.topic || "General",
          subject: q.subject || "General",
        },
      });
    }
    return ids;
  }

  async getRecommendedDifficulty(studentId: string): Promise<string> {
    const profile = await prisma.studentProfile.findUnique({
      where: { student_id: studentId },
    });
    return profile?.recommended_difficulty || "easy";
  }

  async getQuestions(topic?: string, difficulty?: string, studentId?: string, limit: number = 6) {
    const recommended = studentId ? await this.getRecommendedDifficulty(studentId) : "easy";
    const effectiveDifficulty = difficulty || recommended;

    let questions = await prisma.question.findMany({
      where: {
        difficulty: effectiveDifficulty,
        ...(topic && { topic: { equals: topic, mode: "insensitive" } }),
      },
      take: limit,
      orderBy: { created_at: "desc" },
    });

    if (questions.length === 0 && !difficulty) {
      // Fallback if no questions at that difficulty
      questions = await prisma.question.findMany({
        where: {
          ...(topic && { topic: { equals: topic, mode: "insensitive" } }),
        },
        take: limit,
        orderBy: { created_at: "desc" },
      });
    }

    return questions.map((q: any) => {
      let options: any[] = [];
      try {
        const parsed = JSON.parse(q.options);
        options = Array.isArray(parsed) ? parsed : [];
      } catch (error) {
        options = [];
      }
      const inferredType = options.length > 0 ? "MCQ" : "FILL_BLANK";
      return {
        ...q,
        question: q.question_text,
        question_type: q.question_type || inferredType,
        options,
      };
    });
  }

  async submitAnswer(studentId: string, questionId: string, selectedAnswer: string) {
    const question = await prisma.question.findUnique({ where: { id: questionId } });
    if (!question) throw new Error("Question not found");

    const profile = await prisma.studentProfile.findUnique({ where: { student_id: studentId } });
    const current = profile?.recommended_difficulty || "easy";
    
    // safe comparison
    const isCorrect = question.correct_answer.trim().toLowerCase() === selectedAnswer.trim().toLowerCase();
    const recommended = adjustDifficulty(current, isCorrect);

    await prisma.studentProfile.upsert({
      where: { student_id: studentId },
      update: {
        recommended_difficulty: recommended,
        total_questions_answered: { increment: 1 },
        correct_answers: isCorrect ? { increment: 1 } : undefined,
        last_activity: new Date(),
      },
      create: {
        student_id: studentId,
        recommended_difficulty: recommended,
        total_questions_answered: 1,
        correct_answers: isCorrect ? 1 : 0,
        last_activity: new Date(),
      },
    });

    return {
      question_id: questionId,
      correct: isCorrect,
      correct_answer: question.correct_answer,
      previous_difficulty: current,
      recommended_difficulty: recommended,
      explanation: question.explanation,
    };
  }

  async dashboard() {
    const sources = await prisma.source.findMany({
      include: {
        _count: {
          select: { chunks: true, questions: true }
        }
      },
      orderBy: { upload_date: "desc" }
    });

    const totalChunks = await prisma.chunk.count();
    const totalQuestions = await prisma.question.count();
    
    // Approximation since we no longer save every attempt strictly to its own table
    const aggregate = await prisma.studentProfile.aggregate({
      _sum: { total_questions_answered: true }
    });

    const totalAttempts = aggregate?._sum?.total_questions_answered || 0;

    return {
      sources: sources.map((s: any) => ({
        id: s.id,
        filename: s.filename,
        subject: s.subject,
        topic: s.topic,
        chunk_count: s._count.chunks,
        question_count: s._count.questions,
      })),
      total_chunks: totalChunks,
      total_questions: totalQuestions,
      total_attempts: totalAttempts,
    };
  }
}

export const repository = new QuizRepository();
