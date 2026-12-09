export const fmt = (n: number) => n.toLocaleString();

export const plural = (n: number, word: string) => `${fmt(n)} ${word}${n === 1 ? "" : "s"}`;
