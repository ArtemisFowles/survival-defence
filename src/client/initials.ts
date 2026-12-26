/** Two letters for a name: "Bot 2" is B2 and "Anna" is AN. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).map((word) => [...word]);
  const letters = words.length > 1 ? [words[0]![0], words.at(-1)![0]] : words[0]!.slice(0, 2);
  return letters.join('').toUpperCase();
}
