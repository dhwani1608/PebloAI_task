"use client";

import { useState, useEffect } from "react";
import { Upload, BookOpen, Brain, Activity, Target, Sparkles } from "lucide-react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export default function Home() {
  const [dashboard, setDashboard] = useState<any>(null);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/dashboard`);
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Dashboard request failed with status ${res.status}: ${body}`);
      }
      const data = await res.json();
      setDashboard(data);
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setDashboard({ sources: [], total_questions: 0, total_attempts: 0 });
      setErrorMessage(err instanceof Error ? err.message : "Failed to load dashboard.");
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    setUploading(true);
    const formData = new FormData();
    formData.append("file", e.target.files[0]);

    try {
      const res = await fetch(`${API_BASE_URL}/api/ingest`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Ingest request failed with status ${res.status}: ${body}`);
      }
      await fetchDashboard();
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const generateQuiz = async (sourceId: string) => {
    setGenerating(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/generate-quiz`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_id: sourceId, limit_per_chunk: 3 }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Generate quiz request failed with status ${res.status}: ${body}`);
      }
      await fetchDashboard();
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Quiz generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const deleteSource = async (sourceId: string) => {
    if (!confirm("Delete this source and its questions? This cannot be undone.")) return;
    setDeletingId(sourceId);
    try {
      const res = await fetch(`${API_BASE_URL}/api/sources/${sourceId}`, { method: "DELETE" });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Delete request failed with status ${res.status}: ${body}`);
      }
      await fetchDashboard();
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  };

  if (!dashboard) return <div className="animate-pulse">Loading dashboard...</div>;

  return (
    <div className="space-y-10">
      {errorMessage && (
        <div className="glass rounded-2xl p-4 border border-rose-200 bg-rose-50 text-rose-900 text-sm font-semibold">
          {errorMessage}
        </div>
      )}
      <section className="grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] gap-6 items-stretch fade-up">
        <div className="glass rounded-3xl p-8 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-[color:var(--accent-soft)] text-[color:var(--accent)]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[color:var(--muted)]">Learning Pipeline</p>
              <h2 className="text-2xl font-bold text-[color:var(--ink)]">Ingest. Structure. Personalize.</h2>
            </div>
          </div>
          <p className="text-[color:var(--muted)] leading-relaxed">
            Upload a PDF and the system extracts the knowledge graph, generates quiz questions with Gemini, and adapts difficulty based on learner performance.
          </p>
          <div className="flex flex-wrap gap-3">
            <div className="px-4 py-2 rounded-full bg-white border border-[color:var(--line)] text-sm font-semibold text-[color:var(--ink)]">
              Structured chunks
            </div>
            <div className="px-4 py-2 rounded-full bg-white border border-[color:var(--line)] text-sm font-semibold text-[color:var(--ink)]">
              MCQ + Fill-in
            </div>
            <div className="px-4 py-2 rounded-full bg-white border border-[color:var(--line)] text-sm font-semibold text-[color:var(--ink)]">
              Adaptive levels
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="glass rounded-3xl p-6 flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white border border-[color:var(--line)] text-[color:var(--accent)]">
              <BookOpen className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-[color:var(--muted)]">Total Sources</p>
              <p className="text-2xl font-bold text-[color:var(--ink)]">{dashboard.sources?.length || 0}</p>
            </div>
          </div>
          <div className="glass rounded-3xl p-6 flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white border border-[color:var(--line)] text-[color:var(--accent)]">
              <Brain className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-[color:var(--muted)]">Questions Generated</p>
              <p className="text-2xl font-bold text-[color:var(--ink)]">{dashboard.total_questions}</p>
            </div>
          </div>
          <div className="glass rounded-3xl p-6 flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-white border border-[color:var(--line)] text-[color:var(--accent)]">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-[color:var(--muted)]">Student Attempts</p>
              <p className="text-2xl font-bold text-[color:var(--ink)]">{dashboard.total_attempts}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="glass rounded-3xl p-8 border-dashed border-2 border-[color:var(--line)] text-center fade-up">
        <Upload className="w-8 h-8 text-[color:var(--muted)] mx-auto mb-4" />
        <h3 className="text-xl font-semibold text-[color:var(--ink)] mb-2">Ingest New Content</h3>
        <p className="text-[color:var(--muted)] mb-6">Upload an educational PDF to parse, clean, and chunk into learning-ready material.</p>
        <label className="cursor-pointer inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-semibold rounded-full text-white bg-[color:var(--accent)] hover:bg-[color:var(--accent-strong)] transition">
          {uploading ? "Uploading..." : "Select PDF Document"}
          <input type="file" className="hidden" accept=".pdf" onChange={handleUpload} disabled={uploading} />
        </label>
      </section>

      <section className="fade-up">
        <h2 className="text-xl font-bold text-[color:var(--ink)] mb-4 flex items-center">
          <Target className="w-5 h-5 mr-2 text-[color:var(--accent)]" />
          Knowledge Sources
        </h2>
        <div className="space-y-4">
          {dashboard.sources.map((source: any) => {
            const topic = source.topic || source.subject || "General";
            return (
              <div key={source.id} className="glass rounded-3xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div>
                  <h4 className="font-semibold text-[color:var(--ink)]">{source.filename}</h4>
                  <p className="text-sm text-[color:var(--muted)]">
                    {source.chunk_count} chunks | {source.question_count} questions
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                    {source.subject && (
                      <span className="px-3 py-1 rounded-full bg-white border border-[color:var(--line)]">{source.subject}</span>
                    )}
                    {source.topic && (
                      <span className="px-3 py-1 rounded-full bg-white border border-[color:var(--line)]">{source.topic}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => generateQuiz(source.id)}
                    disabled={generating}
                    className="px-4 py-2 text-sm font-semibold text-[color:var(--accent)] bg-[color:var(--accent-soft)] rounded-full hover:brightness-95 transition"
                  >
                    {generating ? "Generating..." : "Generate Quiz"}
                  </button>
                  <button
                    onClick={() => deleteSource(source.id)}
                    disabled={deletingId === source.id}
                    className="px-4 py-2 text-sm font-semibold text-rose-700 bg-rose-50 rounded-full hover:bg-rose-100 transition"
                  >
                    {deletingId === source.id ? "Deleting..." : "Delete"}
                  </button>
                  {source.question_count > 0 && (
                    <a
                      href={`/quiz?topic=${encodeURIComponent(topic)}`}
                      className="px-5 py-2 text-sm font-semibold text-white bg-[color:var(--ink)] rounded-full hover:opacity-90 transition"
                    >
                      Take Quiz
                    </a>
                  )}
                </div>
              </div>
            );
          })}
          {dashboard.sources.length === 0 && (
            <div className="text-center py-12 text-[color:var(--muted)] glass rounded-3xl">
              No sources uploaded yet.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
