"""Build a self-contained HTML viewer from a raw player-stats Parquet file.

Usage:
    uv run python -m nfl_pre_snap.build_viewer            # season 2025
    uv run python -m nfl_pre_snap.build_viewer --season 2026
Output: data/view/player_stats_<season>.html (git-ignored; open it in a browser).
"""

import argparse
import json
import sys
from pathlib import Path

import polars as pl

# Curated subset for the viewer; the Parquet file keeps all columns.
COLUMNS = [
    "player_display_name", "player_id", "position", "team", "opponent_team", "week",
    "targets", "receptions", "receiving_yards", "receiving_tds",
    "receiving_air_yards", "receiving_yards_after_catch", "receiving_epa",
    "target_share", "air_yards_share", "wopr", "racr", "fantasy_points_ppr",
]

TEMPLATE = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>PRESNAP · Weekly Player Stats __SEASON__</title>
<style>
:root{--bg:#fff;--fg:#1a1d23;--mut:#6b7280;--line:#e5e7eb;--head:#f3f4f6;--acc:#2563eb}
@media(prefers-color-scheme:dark){:root{--bg:#111318;--fg:#e5e7eb;--mut:#9ca3af;--line:#262b34;--head:#1a1e26;--acc:#60a5fa}}
body{margin:0;background:var(--bg);color:var(--fg);font:14px system-ui,sans-serif;padding:16px}
h1{font-size:18px;margin:0 0 4px}.sub{color:var(--mut);margin-bottom:12px}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;align-items:center}
input,select,button{font:inherit;padding:6px 8px;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--fg)}
button{cursor:pointer}button:disabled{opacity:.4;cursor:default}
.wrap{overflow-x:auto;border:1px solid var(--line);border-radius:8px}
table{border-collapse:collapse;width:100%;white-space:nowrap}
th,td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:right}
th{background:var(--head);position:sticky;top:0;cursor:pointer;user-select:none}
th.s{color:var(--acc)}td.l,th.l{text-align:left}td.n{color:var(--mut)}
tr.p{cursor:pointer}tr.p:hover{background:var(--head)}
tr.d>td{padding:8px 0 8px 24px;background:var(--head)}tr.d table{background:var(--bg)}tr.d th{position:static;cursor:default}
.pg{margin-top:10px;display:flex;gap:8px;align-items:center;color:var(--mut)}
</style></head><body>
<h1>Weekly player stats · __SEASON__ regular season</h1>
<div class="sub" id="sub"></div>
<div class="bar">
<input id="q" placeholder="Search player…">
<select id="pos"><option value="">All positions</option></select>
<select id="team"><option value="">All teams</option></select>
<label>Min season targets <input id="mt" type="number" min="0" value="0" style="width:64px"></label>
</div>
<div class="wrap"><table><thead id="h"></thead><tbody id="b"></tbody></table></div>
<div class="pg"><button id="prev">Prev</button><span id="info"></span><button id="next">Next</button></div>
<script>
const COLS=__COLS__, ROWS=__ROWS__, PAGE=100;
const ix=Object.fromEntries(COLS.map((c,i)=>[c,i]));
const SUM=["targets","receptions","receiving_yards","receiving_tds","receiving_air_yards","receiving_yards_after_catch","receiving_epa","fantasy_points_ppr"];
const AVG=["target_share","wopr"];
const GAME=["week","opponent_team","team","targets","receptions","receiving_yards","receiving_tds","receiving_air_yards","receiving_yards_after_catch","receiving_epa","target_share","air_yards_share","wopr","racr","fantasy_points_ppr"];
const TOP=["player","position","team","games",...SUM,...AVG];
const TXT=new Set(["player","position","team","opponent_team"]);
const $=id=>document.getElementById(id);
const num=v=>v==null?0:v;
// group rows by player_id (rows with no id are excluded and counted)
const by=new Map();let noId=0;
for(const r of ROWS){const id=r[ix.player_id];if(id==null){noId++;continue}
 if(!by.has(id))by.set(id,[]);by.get(id).push(r)}
const PLAYERS=[...by.entries()].map(([id,g])=>{
 g.sort((a,b)=>a[ix.week]-b[ix.week]);
 const last=g[g.length-1],o={id,games:g,player:last[ix.player_display_name],position:last[ix.position],
  team:last[ix.team],teams:new Set(g.map(r=>r[ix.team])),n:g.length};
 for(const c of SUM)o[c]=g.reduce((t,r)=>t+num(r[ix[c]]),0);
 for(const c of AVG)o[c]=g.reduce((t,r)=>t+num(r[ix[c]]),0)/g.length;
 o.games=g;o.games_n=g.length;return o});
function fill(sel,vals){[...new Set(vals)].sort().forEach(v=>sel.add(new Option(v,v)))}
fill($("pos"),PLAYERS.map(p=>p.position));fill($("team"),ROWS.map(r=>r[ix.team]));
$("sub").textContent=PLAYERS.length.toLocaleString()+" players · click a player to see their games, week 1 to 18"+
 (noId?` · ${noId} rows without a player id are not shown`:"")+". Totals are sums over played games; target share and WOPR are per-game averages.";
let sortCol="receiving_yards",desc=true,page=0,view=[];const open=new Set();
const lab=c=>(c==="games"?"games":c.replace(/_/g," "));
$("h").innerHTML="<tr>"+TOP.map(c=>`<th data-c="${c}" class="${TXT.has(c)?"l":""}">${lab(c)}</th>`).join("")+"</tr>";
function run(){
 const q=$("q").value.toLowerCase(),ps=$("pos").value,t=$("team").value,mt=+$("mt").value||0;
 view=PLAYERS.filter(p=>(!q||p.player.toLowerCase().includes(q))&&(!ps||p.position===ps)&&(!t||p.teams.has(t))&&p.targets>=mt);
 const k=sortCol==="games"?"games_n":sortCol;
 view.sort((a,b)=>{const x=a[k],y=b[k];return(x>y?1:x<y?-1:0)*(desc?-1:1)});
 page=Math.min(page,Math.max(0,Math.ceil(view.length/PAGE)-1));draw();
}
function fmt(v,c){if(v==null)return"";return typeof v==="number"&&!Number.isInteger(v)?v.toFixed(c.includes("share")||c==="wopr"?3:2):v}
function detail(p){
 return `<tr class="d"><td colspan="${TOP.length}"><div class="wrap"><table><thead><tr>`+
  GAME.map(c=>`<th class="${TXT.has(c)?"l":""}">${lab(c)}</th>`).join("")+"</tr></thead><tbody>"+
  p.games.map(r=>"<tr>"+GAME.map(c=>{const v=r[ix[c]];return `<td class="${TXT.has(c)?"l":""}${v==null?" n":""}">${fmt(v,c)}</td>`}).join("")+"</tr>").join("")+
  "</tbody></table></div></td></tr>";
}
function draw(){
 $("b").innerHTML=view.slice(page*PAGE,page*PAGE+PAGE).map(p=>{
  const o=open.has(p.id);
  const cells=TOP.map(c=>{const v=c==="games"?p.games_n:p[c];return `<td class="${TXT.has(c)?"l":""}">${c==="player"?(o?"▾ ":"▸ ")+v:fmt(v,c)}</td>`}).join("");
  return `<tr class="p" data-id="${p.id}">${cells}</tr>`+(o?detail(p):"")}).join("");
 document.querySelectorAll("#h th").forEach(h=>h.classList.toggle("s",h.dataset.c===sortCol));
 $("info").textContent=`${view.length.toLocaleString()} players · page ${page+1} of ${Math.max(1,Math.ceil(view.length/PAGE))}`;
 $("prev").disabled=page===0;$("next").disabled=(page+1)*PAGE>=view.length;
}
$("h").onclick=e=>{const c=e.target.dataset.c;if(!c)return;desc=c===sortCol?!desc:!TXT.has(c);sortCol=c;page=0;run()};
$("b").onclick=e=>{const tr=e.target.closest("tr.p");if(!tr)return;const id=tr.dataset.id;open.has(id)?open.delete(id):open.add(id);draw()};
["q","pos","team","mt"].forEach(id=>$(id).addEventListener("input",()=>{page=0;run()}));
$("prev").onclick=()=>{page--;draw()};$("next").onclick=()=>{page++;draw()};
run();
</script></body></html>
"""


def build(season: int) -> Path:
    src = Path("data/raw") / str(season) / f"player_stats_week_reg_{season}.parquet"
    if not src.exists():
        raise FileNotFoundError(f"{src} not found; run nfl_pre_snap.ingest_player_stats first")
    df = pl.read_parquet(src).select(COLUMNS)
    rows = json.dumps(df.rows(), separators=(",", ":")).replace("</", "<\\/")
    html = (
        TEMPLATE.replace("__SEASON__", str(season))
        .replace("__COLS__", json.dumps(COLUMNS))
        .replace("__ROWS__", rows)
    )
    out = Path("data/view") / f"player_stats_{season}.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    return out


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("--season", type=int, default=2025)
    args = p.parse_args(argv)
    try:
        out = build(args.season)
    except Exception as e:
        print(f"build failed for season {args.season}: {e!r}", file=sys.stderr)
        return 1
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
