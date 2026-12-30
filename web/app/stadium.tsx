import {
  Defender,
  EastStand,
  Floodlight,
  Moon,
  NightSky,
  PassTrail,
  PlayerShadow,
  Quarterback,
  Receiver,
  ReleaseQuarterback,
  StrideReceiver,
  Sun,
  TrailDefender,
  Turf,
  WestStand,
} from "./illustrations";

export function Sky() {
  return (
    <svg className="sky" aria-hidden="true" viewBox="0 0 1440 370">
      <NightSky />
      <Sun x={1168} y={60} />
      <Moon x={1180} y={69} scale={0.75} />
    </svg>
  );
}

/** `redrawn` uses the new player art. The coming soon page keeps the old art until launch. */
export function Stadium({ redrawn }: { redrawn?: boolean }) {
  const [Passer, Cover, Catcher] = redrawn
    ? [ReleaseQuarterback, TrailDefender, StrideReceiver]
    : [Quarterback, Defender, Receiver];

  // Paper's field starts at y=233. Keep the players aligned with the pass
  // when the console moves below the field on narrow screens.
  return (
    <svg className="stadium" aria-hidden="true" viewBox="0 0 1440 682">
      <Floodlight />
      <Floodlight x={195} y={136} scale={0.68} />
      <Floodlight x={1288} />
      <Floodlight x={1142} y={136} scale={0.68} />
      <WestStand y={151} />
      <EastStand x={984} y={151} />
      <Turf y={368} />
      <g className="players">
        <g className="quarterback">
          <PlayerShadow x={94} y={467} scale={0.85} />
          <Passer x={104} y={322} />
        </g>
        <g className="defender">
          <PlayerShadow x={1146} y={467} scale={0.85} />
          <Cover x={1146} y={337} />
        </g>
        <g className="receiver">
          <PlayerShadow x={1288} y={467} scale={0.85} />
          <Catcher x={1279} y={343} />
        </g>
        <g className="pass">
          <PassTrail x={230} y={231} />
        </g>
      </g>
    </svg>
  );
}
