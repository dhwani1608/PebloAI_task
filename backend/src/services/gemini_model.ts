const MODEL_CACHE: { value?: string } = {};

function stripModelPrefix(modelName: string) {
  return modelName.startsWith("models/") ? modelName.slice("models/".length) : modelName;
}

async function listModels(apiKey: string) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`ListModels failed with status ${res.status}: ${body}`);
  }
  return res.json() as Promise<{ models?: { name: string; supportedGenerationMethods?: string[] }[] }>;
}

export async function resolveGeminiModel(preferred?: string) {
  if (MODEL_CACHE.value) return MODEL_CACHE.value;

  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is required to resolve Gemini model.");
  }

  let candidates: string[] = [];
  try {
    const data = await listModels(apiKey);
    candidates = (data.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map(m => stripModelPrefix(m.name));
  } catch (error) {
    if (preferred) return preferred;
    throw error;
  }

  if (preferred && candidates.includes(preferred)) {
    MODEL_CACHE.value = preferred;
    return preferred;
  }

  const preferenceOrder = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
  ];

  let selected = candidates.find(name => preferenceOrder.includes(name));
  if (!selected && candidates.length > 0) selected = candidates[0];

  if (!selected) {
    throw new Error("No Gemini models with generateContent are available for this API key.");
  }

  MODEL_CACHE.value = selected;
  return selected;
}
