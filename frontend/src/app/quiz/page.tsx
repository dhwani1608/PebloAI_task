"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle, XCircle, ChevronRight, AlertCircle, Gauge } from "lucide-react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

export default function QuizTakePage() {
  const searchParams = useSearchParams();
  const topic = searchParams.get("topic") || "";

  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [recommendedDifficulty, setRecommendedDifficulty] = useState("easy");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    fetchQuiz();
  }, [topic]);

  const fetchQuiz = async (difficulty?: string) => {
    setLoading(true);
    try {
      let url = `${API_BASE_URL}/api/quiz?topic=${encodeURIComponent(topic)}&student_id=S001`;
      if (difficulty) url += `&difficulty=${difficulty}`;

      const res = await fetch(url);
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Quiz request failed with status ${res.status}: ${body}`);
      }
      const data = await res.json();
      setQuestions(data.items);
      setRecommendedDifficulty(data.current_recommended);
      setCurrentIndex(0);
      setSelectedAnswer(null);
      setFeedback(null);
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Failed to load quiz.");
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerSubmit = async () => {
    if (!selectedAnswer) return;
    const currentQ = questions[currentIndex];

    try {
      const res = await fetch(`${API_BASE_URL}/api/submit-answer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          student_id: "S001",
          question_id: currentQ.id,
          selected_answer: selectedAnswer,
        }),
      });
      if (!res.ok) {
        const body = await res.text();
        throw new Error(`Submit answer request failed with status ${res.status}: ${body}`);
      }
      const data = await res.json();
      setFeedback(data);
      setErrorMessage(null);
    } catch (err) {
      console.error(err);
      setErrorMessage(err instanceof Error ? err.message : "Failed to submit answer.");
    }
  };

  const nextQuestion = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(c => c + 1);
      setSelectedAnswer(null);
      setFeedback(null);
    } else {
      fetchQuiz(feedback?.recommended_difficulty);
    }
  };

  if (loading) {
    return <div className="text-center py-12 animate-pulse text-[color:var(--muted)]">Loading your personalized quiz...</div>;
  }

  if (errorMessage) {
    return (
      <div className="glass rounded-2xl p-4 border border-rose-200 bg-rose-50 text-rose-900 text-sm font-semibold">
        {errorMessage}
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="text-center py-12 glass rounded-3xl">
        <AlertCircle className="w-12 h-12 text-[color:var(--muted)] mx-auto mb-4" />
        <h2 className="text-xl font-bold text-[color:var(--ink)] mb-2">No Questions Found</h2>
        <p className="text-[color:var(--muted)] mb-6">Try generating some questions for this source first.</p>
        <a href="/" className="text-[color:var(--accent)] font-semibold hover:opacity-80">
          Return Home
        </a>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const displayQuestion = currentQ.question || currentQ.question_text || "Question text missing.";
  const rawType = String(currentQ.question_type || "").toUpperCase();
  const optionList = Array.isArray(currentQ.options) ? currentQ.options : [];
  const isTrueFalse = rawType.includes("TRUE");
  const normalizedOptions = isTrueFalse && optionList.length === 0 ? ["True", "False"] : optionList;
  const isFillBlank = rawType.includes("FILL") || normalizedOptions.length === 0;
  const progress = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-6 fade-up">
      <div className="glass rounded-3xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">Adaptive Quiz</p>
          <h2 className="text-2xl font-bold text-[color:var(--ink)]">Topic: {topic || "General"}</h2>
          <p className="text-sm text-[color:var(--muted)]">Question {currentIndex + 1} of {questions.length}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-white border border-[color:var(--line)] text-[color:var(--accent)]">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">Recommended</p>
            <p className="text-base font-bold text-[color:var(--ink)]">{recommendedDifficulty}</p>
          </div>
        </div>
      </div>

      <div className="glass rounded-3xl p-8">
        <div className="mb-6">
          <div className="h-2 rounded-full bg-[color:var(--surface-muted)] overflow-hidden">
            <div className="h-full bg-[color:var(--accent)] transition-all" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            <span>Progress</span>
            <span>{progress}%</span>
          </div>
        </div>

        <div className="mb-4">
          <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider
            ${currentQ.difficulty === "easy" ? "bg-emerald-100 text-emerald-800" :
              currentQ.difficulty === "medium" ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-800"}`}>
            {currentQ.difficulty} Level
          </span>
        </div>

        <h3 className="text-2xl font-bold text-[color:var(--ink)] mb-6">{displayQuestion}</h3>

        <div className="space-y-3 mb-8">
          {isFillBlank ? (
            <input
              type="text"
              className="w-full px-4 py-3 rounded-2xl border border-[color:var(--line)] focus:outline-none focus:ring-2 focus:ring-[color:var(--accent)] text-lg bg-white"
              placeholder="Type your answer here..."
              value={selectedAnswer || ""}
              onChange={e => setSelectedAnswer(e.target.value)}
              disabled={feedback !== null}
            />
          ) : (
            normalizedOptions.map((opt: string, i: number) => {
              const isSelected = selectedAnswer === opt;
              const isCorrectTarget = feedback && opt === feedback.correct_answer;
              const isWrongSelection = feedback && isSelected && !feedback.correct;

              let style = "border-[color:var(--line)] hover:border-[color:var(--accent)] text-[color:var(--ink)] bg-white";
              if (isSelected && !feedback) style = "border-[color:var(--accent)] bg-[color:var(--accent-soft)] text-[color:var(--ink)] ring-1 ring-[color:var(--accent)]";
              if (isCorrectTarget) style = "border-emerald-500 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500";
              if (isWrongSelection) style = "border-rose-500 bg-rose-50 text-rose-900 ring-1 ring-rose-500";

              return (
                <button
                  key={i}
                  disabled={feedback !== null}
                  onClick={() => setSelectedAnswer(opt)}
                  className={`w-full text-left px-5 py-4 rounded-2xl border text-lg font-medium transition-all duration-200 ${style}`}
                >
                  <span className="flex items-center justify-between">
                    {opt}
                    {isCorrectTarget && <CheckCircle className="w-5 h-5 text-emerald-600" />}
                    {isWrongSelection && <XCircle className="w-5 h-5 text-rose-600" />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {feedback && (
          <div className={`p-5 rounded-2xl mb-6 flex space-x-4 ${feedback.correct ? "bg-emerald-50" : "bg-rose-50"}`}>
            <div className="flex-shrink-0 mt-0.5">
              {feedback.correct ? (
                <CheckCircle className="w-6 h-6 text-emerald-600" />
              ) : (
                <XCircle className="w-6 h-6 text-rose-600" />
              )}
            </div>
            <div>
              <p className={`font-bold mb-1 ${feedback.correct ? "text-emerald-900" : "text-rose-900"}`}>
                {feedback.correct ? "Excellent work!" : "Not quite right."}
              </p>
              <p className={`text-sm ${feedback.correct ? "text-emerald-700" : "text-rose-700"}`}>
                {feedback.explanation}
              </p>
              {!feedback.correct && currentQ.question_type === "FILL_BLANK" && (
                <p className="mt-2 text-sm font-medium text-rose-800">
                  Correct answer was: {feedback.correct_answer}
                </p>
              )}
              <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-[color:var(--muted)]">
                Next recommended level:{" "}
                <span className={
                  feedback.recommended_difficulty === "easy" ? "text-emerald-600" :
                  feedback.recommended_difficulty === "medium" ? "text-amber-600" : "text-rose-600"
                }>{feedback.recommended_difficulty}</span>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end">
          {!feedback ? (
            <button
              disabled={!selectedAnswer}
              onClick={handleAnswerSubmit}
              className="px-6 py-3 bg-[color:var(--accent)] hover:bg-[color:var(--accent-strong)] disabled:opacity-50 disabled:cursor-not-allowed text-white text-base font-bold rounded-full transition shadow-sm"
            >
              Submit Answer
            </button>
          ) : (
            <button
              onClick={nextQuestion}
              className="px-6 py-3 bg-[color:var(--ink)] hover:opacity-90 text-white text-base font-bold rounded-full flex items-center transition shadow-sm"
            >
              Next Question <ChevronRight className="w-5 h-5 ml-2" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
