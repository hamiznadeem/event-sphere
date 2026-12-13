const tones = ["lime", "mint", "blue", "lavender", "peach"];

export function tileStyle(index) {
  return {
    backgroundColor: `var(--tile-${tones[index % tones.length]})`,
    color: "var(--tile-text)",
  };
}
