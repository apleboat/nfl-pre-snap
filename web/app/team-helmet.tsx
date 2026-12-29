import { teams } from "./teams";

// One letter per pixel: Shell, Light, Dark, Accent stripe, Neutral opening and Guard.
const art = [
  "...AAAAA.....",
  ".LAASSSAAA...",
  ".LSSSSSSSAA..",
  "LSSSSSSSSSS..",
  "LSSSSSSNNNN..",
  "SSSSSSNNNNGG.",
  "SSSSSSNNNNNGG",
  "DSSSNSSGGGGGG",
  ".DSSSSSGNNNNG",
  "..DDSSSGGGGGG",
  "....DDD.GGGG.",
];

const shape = (letter: string) =>
  art.flatMap((row, y) => [...row].map((pixel, x) => (pixel === letter ? `M${x} ${y}h1v1h-1Z` : ""))).join("");

const shapes = Object.fromEntries([..."SLDANG"].map((letter) => [letter, shape(letter)]));

/** A small helmet in the team's jersey and glove colors. The team's name goes next to it as text. */
export default function TeamHelmet({ code }: { code: string }) {
  const { jersey, gloves } = teams[code];
  const colors = {
    A: gloves,
    L: `color-mix(in srgb, ${jersey}, #fff 38%)`,
    S: `color-mix(in srgb, ${jersey}, #fff 6%)`,
    D: `color-mix(in srgb, ${jersey}, #000 30%)`,
    N: "#050905",
    G: "#c6cfd2",
  };

  return (
    <svg aria-hidden width={26} height={22} viewBox="0 0 13 11" shapeRendering="crispEdges">
      {Object.entries(colors).map(([letter, fill]) => <path key={letter} d={shapes[letter]} style={{ fill }} />)}
    </svg>
  );
}
