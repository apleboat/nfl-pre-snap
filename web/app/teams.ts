const cities: Record<string, string> = {
  ARI: "Arizona", ATL: "Atlanta", BAL: "Baltimore", BUF: "Buffalo", CAR: "Carolina",
  CHI: "Chicago", CIN: "Cincinnati", CLE: "Cleveland", DAL: "Dallas", DEN: "Denver",
  DET: "Detroit", GB: "Green Bay", HOU: "Houston", IND: "Indianapolis", JAX: "Jacksonville",
  KC: "Kansas City", LA: "LA Rams", LAC: "LA Chargers", LV: "Las Vegas", MIA: "Miami",
  MIN: "Minnesota", NE: "New England", NO: "New Orleans", NYG: "NY Giants", NYJ: "NY Jets",
  PHI: "Philadelphia", PIT: "Pittsburgh", SEA: "Seattle", SF: "San Francisco",
  TB: "Tampa Bay", TEN: "Tennessee", WAS: "Washington",
};

/** Falls back to the code, so a relocated team's old code still shows. */
export const city = (code: string) => cities[code] ?? code;
