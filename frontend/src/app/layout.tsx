import "./globals.css";
import React from "react";
import { Fraunces, Manrope } from "next/font/google";

const displayFont = Fraunces({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-display",
});

const bodyFont = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

export const metadata = {
  title: "Peblo Adaptive Quiz Engine",
  description: "Generate and answer quiz questions from PDFs.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${displayFont.variable} ${bodyFont.variable} antialiased`}>
        <main className="page-shell">
          <div className="max-w-5xl mx-auto space-y-10">
            <header className="flex flex-col gap-4 border-b border-[color:var(--line)] pb-8">
              <p className="text-sm font-semibold tracking-[0.3em] uppercase text-[color:var(--accent)]">
                PebloAI Learning Studio
              </p>
              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-6">
                <div>
                  <h1 className="text-4xl md:text-5xl font-extrabold text-[color:var(--ink)]" style={{ fontFamily: "var(--font-display)" }}>
                    Adaptive Quiz Engine
                  </h1>
                  <p className="mt-2 text-base md:text-lg text-[color:var(--muted)] max-w-2xl">
                    Turn PDFs into guided practice with structured content, smart question generation, and personalized difficulty curves.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--muted)]">
                  <span className="px-3 py-2 rounded-full bg-white/70 border border-[color:var(--line)]">PDF Ingestion</span>
                  <span className="px-3 py-2 rounded-full bg-white/70 border border-[color:var(--line)]">Gemini LLM</span>
                </div>
              </div>
            </header>
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
