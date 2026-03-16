import { v4 as uuidv4 } from "uuid";
import fs from "fs/promises";
import path from "path";
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { resolveGeminiModel } from "./gemini_model";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY || "";
const modelName = process.env.GEMINI_MODEL || "";
const genAI = new GoogleGenerativeAI(apiKey);

export interface ParsedDocument {
  source_id: string;
  filename: string;
  subject: string;
  topic: string;
  grade: number | null;
  raw_text: string;
  chunks: any[];
  processing_ms: number;
}

export function inferMetadata(filename: string): { subject: string; topic: string; grade: number | null } {
  const normalized = path.parse(filename).name.toLowerCase().replace(/-/g, "_").replace(/ /g, "_");
  let subject = "General";
  if (normalized.includes("math") || normalized.includes("number")) {
    subject = "Math";
  } else if (normalized.includes("science") || normalized.includes("plants") || normalized.includes("animals")) {
    subject = "Science";
  } else if (normalized.includes("grammar") || normalized.includes("english") || normalized.includes("vocabulary")) {
    subject = "English";
  }

  let topic = "Learning Content";
  const topicMap: Record<string, string> = {
    shapes: "Shapes",
    plants_animals: "Plants and Animals",
    plants: "Plants and Animals",
    animals: "Plants and Animals",
    grammar: "Grammar and Vocabulary",
    vocabulary: "Grammar and Vocabulary",
    numbers: "Numbers, Counting and Shapes",
  };
  
  for (const [key, value] of Object.entries(topicMap)) {
    if (normalized.includes(key)) {
      topic = value;
      break;
    }
  }

  const gradeMatch = normalized.match(/grade[_\s]?(\d+)/);
  const grade = gradeMatch ? parseInt(gradeMatch[1], 10) : null;
  return { subject, topic, grade };
}

export async function extractTextFromPdf(filePath: string): Promise<string> {
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required to extract PDF content.");
  }

  const dataBuffer = await fs.readFile(filePath);
  const base64 = dataBuffer.toString("base64");

  const resolvedModel = await resolveGeminiModel(modelName);
  const model = genAI.getGenerativeModel({
    model: resolvedModel,
    generationConfig: {
      responseMimeType: "application/json",
    },
  });

  const prompt =
    "Extract the full readable text from the PDF. " +
    'Return JSON with a single key: {"text": "..."}';

  const result = await model.generateContent([
    { text: prompt },
    {
      inlineData: {
        mimeType: "application/pdf",
        data: base64,
      },
    },
  ]);

  const responseText = result.response.text();
  try {
    const parsed = JSON.parse(responseText);
    if (parsed && typeof parsed.text === "string") {
      return parsed.text;
    }
  } catch (error) {
    // If JSON parsing fails, fall back to raw response text.
  }

  return responseText;
}

function shouldDropLine(line: string): boolean {
  if (line.length <= 2) return true;
  if (/^[\d\W_]+$/.test(line)) return true;
  const words = line.split(/\s+/);
  if (words.length === 1 && words[0].length < 4) return true;

  const alphaCount = (line.match(/[a-zA-Z]/g) || []).length;
  const uppercaseCount = (line.match(/[A-Z]/g) || []).length;
  const digitCount = (line.match(/\d/g) || []).length;
  const weirdSequences = line.match(/[A-Z]{6,}|\$[A-Z]{3,}|[A-Za-z]{14,}/g);

  if (alphaCount === 0) return true;
  if (digitCount > alphaCount) return true;
  if (uppercaseCount > alphaCount * 0.8 && words.length > 3) return true;
  if (weirdSequences && weirdSequences.length >= Math.max(1, Math.floor(words.length / 3))) return true;

  return false;
}

export function cleanText(rawText: string): string {
  let text = rawText.replace(/\x0c/g, "\n").replace(/\r/g, "\n");
  text = text.replace(/https?:\/\/\S+|www\.\S+/gi, " ");
  
  const lines = text.split("\n").map(l => l.trim());
  const cleanedLines: string[] = [];

  for (const line of lines) {
    if (!line) {
      cleanedLines.push("");
      continue;
    }
    const normalized = line.replace(/\s+/g, " ").trim();
    if (shouldDropLine(normalized)) continue;
    cleanedLines.push(normalized);
  }

  text = cleanedLines.join("\n").replace(/[ \t]+/g, " ");
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

function isUsableParagraph(paragraph: string): boolean {
  const normalized = paragraph.replace(/\s+/g, " ").trim();
  if (normalized.length < 45) return false;
  const words = normalized.split(/\s+/);
  if (words.length < 8) return false;
  
  const alphaCount = (normalized.match(/[a-zA-Z]/g) || []).length;
  if (alphaCount < normalized.length * 0.55) return false;
  
  if (/[A-Z]{8,}|\$[A-Z]{3,}/.test(normalized)) return false;
  
  return true;
}

function buildChunk(sourceId: string, sequenceNo: number, text: string): any {
  let summary = text.split(".").slice(0, 2).join(". ").trim();
  return {
    id: `${sourceId}_CH_${sequenceNo.toString().padStart(2, "0")}`,
    sequence_no: sequenceNo,
    text: text,
    summary: summary.length > 220 ? summary.substring(0, 220) : summary || text.substring(0, 220),
  };
}

export function chunkText(text: string, sourceId: string): any[] {
  const paragraphSegments = text.split("\n\n").map(s => s.trim());
  const paragraphs = paragraphSegments.filter(isUsableParagraph);
  
  const CHUNK_SIZE = 700;
  const CHUNK_OVERLAP = 120;
  
  const chunks: any[] = [];
  let current = "";
  let sequenceNo = 1;

  for (const paragraph of paragraphs) {
    if (current.length + paragraph.length + 2 <= CHUNK_SIZE) {
      current = current ? `${current}\n\n${paragraph}`.trim() : paragraph;
      continue;
    }

    if (current) {
      chunks.push(buildChunk(sourceId, sequenceNo, current));
      sequenceNo += 1;
      const overlapPortion = CHUNK_OVERLAP > 0 ? current.slice(-CHUNK_OVERLAP) : "";
      current = `${overlapPortion}\n${paragraph}`.trim();
    } else {
      chunks.push(buildChunk(sourceId, sequenceNo, paragraph));
      sequenceNo += 1;
    }
  }

  if (current) {
    chunks.push(buildChunk(sourceId, sequenceNo, current));
  }

  return chunks;
}

export async function parseUpload(file: Express.Multer.File, sourceId?: string): Promise<ParsedDocument> {
  const startTime = performance.now();
  
  const resolvedSourceId = sourceId || `SRC_${uuidv4().substring(0, 8).toUpperCase()}`;
  const filename = file.originalname;
  
  const { subject, topic, grade } = inferMetadata(filename);
  const rawText = cleanText(await extractTextFromPdf(file.path));
  const chunks = chunkText(rawText, resolvedSourceId);
  
  // Clean up the temp file
  try {
    await fs.unlink(file.path);
  } catch (error) {
    console.warn("Failed to delete temp file", file.path);
  }

  const processingMs = Math.floor(performance.now() - startTime);

  return {
    source_id: resolvedSourceId,
    filename,
    subject,
    topic,
    grade,
    raw_text: rawText,
    chunks,
    processing_ms: processingMs,
  };
}
