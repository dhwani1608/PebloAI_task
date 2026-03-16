export function adjustDifficulty(current: string, isCorrect: boolean): string {
  if (isCorrect) {
    if (current === "easy") return "medium";
    if (current === "medium") return "hard";
    return "hard";
  } else {
    if (current === "hard") return "medium";
    if (current === "medium") return "easy";
    return "easy";
  }
}
