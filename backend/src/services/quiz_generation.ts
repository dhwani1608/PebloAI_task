import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveGeminiModel } from "./gemini_model";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || "";
const modelName = process.env.GEMINI_MODEL || "";
const genAI = new GoogleGenerativeAI(apiKey);

export async function generateQuestionsForChunk(
  chunk: any,
  topic: string,
  subject: string,
  grade: number | null,
  limit: number
) {
  if (!apiKey) {
    return _buildMockQuestions(chunk, topic, subject, grade, limit);
  }

  try {
    const resolvedModel = await resolveGeminiModel(modelName);
    const model = genAI.getGenerativeModel({
      model: resolvedModel,
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const prompt = `
Generate a JSON array of quiz questions from the provided educational chunk.
Rules:
- Include MCQ, TRUE_FALSE, and FILL_BLANK questions.
- Keep traceability to the source chunk.
- Difficulty values must be easy, medium, or hard.
- The JSON object must have a "questions" array containing objects with these keys: "question", "question_type", "difficulty", "options" (array of strings, empty for FILL_BLANK), "answer", "explanation", "topic", "subject".

Topic: ${topic}
Subject: ${subject}
Limit: ${limit}
Source chunk id: ${chunk.id}
Text:
${chunk.text}
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();
    const parsed = JSON.parse(text);
    return parsed.questions || parsed;
  } catch (error) {
    console.error("Gemini failed, falling back to mock", error);
    return _buildMockQuestions(chunk, topic, subject, grade, limit);
  }
}

function _buildMockQuestions(chunk: any, topic: string, subject: string, grade: number | null, limit: number) {
  // Mock questions for fallback if no API key or API fails
  return [
    {
      question: "Mock Question 1 based on chunk",
      question_type: "MCQ",
      difficulty: "easy",
      options: ["A", "B", "C", "D"],
      answer: "A",
      explanation: "Mock explanation",
      topic: topic,
      subject: subject,
      grade: grade,
    }
  ];
}
