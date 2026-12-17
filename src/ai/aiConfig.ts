export interface AIConfig {
  simulations: number;
  temperature: number;
}

export function getAIConfig(difficulty: string): AIConfig {
  const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  if (difficulty === 'Easy') {
    return { simulations: 1, temperature: 2.1 };
  }
  if (difficulty === 'Medium') {
    return { simulations: isMobile ? 2 : 4, temperature: 0.22 };
  }
  return { simulations: isMobile ? 10 : 25, temperature: 0 };
}
