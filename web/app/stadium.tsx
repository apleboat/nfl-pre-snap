import {
  EastStand,
  Floodlight,
  Football,
  Moon,
  NightSky,
  PassTrail,
  PlayerShadow,
  Quarterback,
  Receiver,
  Turf,
  WestStand,
} from "./illustrations";

export function Sky() {
  return (
    <svg className="sky" aria-hidden="true" viewBox="0 0 1440 370">
      <NightSky />
      <Moon x={1180} y={69} scale={0.75} />
    </svg>
  );
}

export function Stadium() {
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
      <g className="quarterback">
        <PlayerShadow x={80} y={466} />
        <Quarterback x={88} y={300} />
      </g>
      <g className="receiver">
        <PlayerShadow x={1162} y={466} />
        <Receiver x={1166} y={286} />
      </g>
      <PassTrail x={226} y={229} />
      <Football x={971} y={238} />
    </svg>
  );
}
