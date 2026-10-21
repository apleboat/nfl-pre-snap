"""Build a self-contained HTML viewer from a raw player-stats Parquet file.

Usage:
    uv run python -m nfl_pre_snap.build_viewer            # season 2025
    uv run python -m nfl_pre_snap.build_viewer --season 2026
Output: data/view/player_stats_<season>.html (git-ignored; open it in a browser).
"""

import argparse
import json
import sys
import webbrowser
from pathlib import Path

import polars as pl

# Curated subset for the viewer; the Parquet file keeps all columns.
COLUMNS = [
    "player_display_name", "player_id", "position", "team", "opponent_team", "week",
    "targets", "receptions", "receiving_yards", "receiving_tds",
    "receiving_air_yards", "receiving_yards_after_catch", "receiving_epa",
    "target_share", "air_yards_share", "wopr", "racr", "fantasy_points_ppr",
]

TEAM_COLS = [
    "team", "week", "gameday", "gametime", "home_away", "opponent_team", "result", "pf", "pa",
    "spread", "total_line", "roof", "pass_yds", "rush_yds", "pass_yds_allowed", "rush_yds_allowed",
    "pass_epa", "rush_epa", "def_sacks", "def_int",
]

# nflverse team_stats has no division column; static NFL alignment (unchanged since 2002).
DIVISIONS = {
    "AFC East": ["BUF", "MIA", "NE", "NYJ"], "AFC North": ["BAL", "CIN", "CLE", "PIT"],
    "AFC South": ["HOU", "IND", "JAX", "TEN"], "AFC West": ["DEN", "KC", "LV", "LAC"],
    "NFC East": ["DAL", "NYG", "PHI", "WAS"], "NFC North": ["CHI", "DET", "GB", "MIN"],
    "NFC South": ["ATL", "CAR", "NO", "TB"], "NFC West": ["ARI", "LA", "SF", "SEA"],
}


def team_games(season: int) -> pl.DataFrame:
    """One row per team per game: schedule context + that team's stats + opponent yards allowed."""
    raw = Path("data/raw") / str(season)
    sch = pl.read_parquet(raw / f"schedule_reg_{season}.parquet")
    ts = pl.read_parquet(raw / f"team_stats_week_reg_{season}.parquet")

    def side(home: bool) -> pl.DataFrame:
        me, opp = ("home", "away") if home else ("away", "home")
        sign = -1.0 if home else 1.0  # spread_line > 0 means home favored; show favorite as negative
        return sch.select(
            pl.col("game_id"), pl.col("week"), pl.col("gameday"), pl.col("gametime"),
            pl.col(f"{me}_team").alias("team"), pl.col(f"{opp}_team").alias("opponent_team"),
            pl.lit("vs" if home else "@").alias("home_away"),
            pl.col(f"{me}_score").alias("pf"), pl.col(f"{opp}_score").alias("pa"),
            (pl.col("spread_line") * sign).alias("spread"), pl.col("total_line"), pl.col("roof"),
        )

    g = pl.concat([side(True), side(False)])
    g = g.with_columns(
        pl.when(pl.col("pf").is_null()).then(None)
        .when(pl.col("pf") > pl.col("pa")).then(pl.lit("W"))
        .when(pl.col("pf") < pl.col("pa")).then(pl.lit("L"))
        .otherwise(pl.lit("T")).alias("result")
    )
    mine = ts.select(
        "game_id", "team",
        pl.col("passing_yards").alias("pass_yds"), pl.col("rushing_yards").alias("rush_yds"),
        pl.col("passing_epa").alias("pass_epa"), pl.col("rushing_epa").alias("rush_epa"),
        "def_sacks", pl.col("def_interceptions").alias("def_int"),
    )
    allowed = ts.select(
        "game_id", pl.col("team").alias("opponent_team"),
        pl.col("passing_yards").alias("pass_yds_allowed"), pl.col("rushing_yards").alias("rush_yds_allowed"),
    )
    return (
        g.join(mine, on=["game_id", "team"], how="left")
        .join(allowed, on=["game_id", "opponent_team"], how="left")
        .select(TEAM_COLS)
    )


SNAP_COLS = [
    "player_id", "week", "team", "opponent", "offense_snaps", "offense_pct",
    "defense_snaps", "defense_pct", "st_snaps", "st_pct",
]
PLAY_COLS = [
    "player_id", "week", "defteam", "qtr", "time", "down", "ydstogo", "yardline_100",
    "air_yards", "yards_gained", "yards_after_catch", "result", "epa", "desc",
]


def snaps_for_viewer(season: int) -> tuple[pl.DataFrame, int]:
    """Snap counts keyed by gsis player_id (via the pfr_id map). Returns (rows, unmapped_count)."""
    raw = Path("data/raw")
    sn = pl.read_parquet(raw / str(season) / f"snap_counts_reg_{season}.parquet")
    ids = (
        pl.read_parquet(raw / "players.parquet")
        .select(pl.col("pfr_id").alias("pfr_player_id"), pl.col("gsis_id").alias("player_id"))
        .drop_nulls()
        .unique("pfr_player_id")
    )
    m = sn.join(ids, on="pfr_player_id", how="left")
    unmapped = m["player_id"].null_count()
    return m.filter(pl.col("player_id").is_not_null()).select(SNAP_COLS), unmapped


def plays_for_viewer(season: int) -> pl.DataFrame:
    """Targeted pass plays (one row per target) keyed by the receiver's gsis player_id."""
    pbp = pl.read_parquet(Path("data/raw") / str(season) / f"pbp_reg_{season}.parquet")
    t = pbp.filter((pl.col("pass_attempt") == 1) & pl.col("receiver_player_id").is_not_null())
    t = t.with_columns(
        pl.col("receiver_player_id").alias("player_id"),
        pl.when(pl.col("interception") == 1).then(pl.lit("INT"))
        .when(pl.col("touchdown") == 1).then(pl.lit("TD"))
        .when(pl.col("complete_pass") == 1).then(pl.lit("Catch"))
        .otherwise(pl.lit("Incomplete")).alias("result"),
    )
    return t.sort("week", "play_id").select(PLAY_COLS)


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
tr.p,tr.g{cursor:pointer}tr.g:hover{background:var(--head)}tr.gd>td{padding:6px 0 6px 20px;background:var(--head)}tr.p:hover{background:var(--head)}
tr.d>td{padding:8px 0 8px 24px;background:var(--head)}tr.d table{background:var(--bg)}tr.d th{position:static;cursor:default}
.st{display:flex;gap:6px;margin-bottom:8px}.st button.on{background:var(--acc);color:#fff;border-color:var(--acc)}
td.desc{white-space:normal;min-width:320px;max-width:520px;text-align:left}
.tabs{display:flex;gap:6px;margin:8px 0 12px}.tabs button.on{background:var(--acc);color:#fff;border-color:var(--acc)}
.pg{margin-top:10px;display:flex;gap:8px;align-items:center;color:var(--mut)}
</style></head><body>
<h1>PRESNAP data viewer · __SEASON__ regular season</h1>
<div class="tabs"><button id="tab-p" class="on">Players</button><button id="tab-t">Teams &amp; schedule</button></div>
<div id="pv">
<div class="sub" id="sub"></div>
<div class="bar">
<input id="q" placeholder="Search player…">
<select id="pos"><option value="">All positions</option></select>
<select id="team"><option value="">All teams</option></select>
<label>Min season targets <input id="mt" type="number" min="0" value="0" style="width:64px"></label>
</div>
<div class="wrap"><table><thead id="h"></thead><tbody id="b"></tbody></table></div>
<div class="pg"><button id="prev">Prev</button><span id="info"></span><button id="next">Next</button></div>
</div>
<div id="tv" hidden>
<div class="sub" id="tsub"></div>
<div class="bar"><input id="tq" placeholder="Search team…"><select id="tdiv"><option value="">All divisions</option></select></div>
<div class="wrap"><table><thead id="th"></thead><tbody id="tb"></tbody></table></div>
</div>
<script>
const COLS=__COLS__, ROWS=__ROWS__, PAGE=100;
const SC=__SCOLS__, SR=__SROWS__, PC=__PCOLS__, PR=__PROWS__;
const sx=Object.fromEntries(SC.map((c,i)=>[c,i])),px=Object.fromEntries(PC.map((c,i)=>[c,i]));
const groupBy=(rows,k)=>{const m=new Map();for(const r of rows){if(!m.has(r[0]))m.set(r[0],[]);m.get(r[0]).push(r)}return m};
const SNAPS=groupBy(SR),PLAYS=groupBy(PR);
const ptab=new Map();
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
const GL=c=>`<th class="${TXT.has(c)?"l":""}">${lab(c)}</th>`;
function logTable(p){
 return `<div class="wrap"><table><thead><tr>`+GAME.map(GL).join("")+"</tr></thead><tbody>"+
  p.games.map(r=>"<tr>"+GAME.map(c=>{const v=r[ix[c]];return `<td class="${TXT.has(c)?"l":""}${v==null?" n":""}">${fmt(v,c)}</td>`}).join("")+"</tr>").join("")+"</tbody></table></div>";
}
const SHOW_S=["week","team","opponent","offense_snaps","offense_pct","defense_snaps","defense_pct","st_snaps","st_pct"];
const pct=v=>v==null?"":Math.round(v*100)+"%";
function snapTable(p){
 const rs=(SNAPS.get(p.id)||[]).slice().sort((a,b)=>a[sx.week]-b[sx.week]);
 if(!rs.length)return `<div class="sub">No snap-count rows matched this player.</div>`;
 const oa=rs.filter(r=>r[sx.offense_snaps]>0);
 const avgO=oa.length?oa.reduce((t,r)=>t+r[sx.offense_pct],0)/oa.length:null;
 return `<div class="sub">${rs.length} games with snap data · average offense snap share in games with offense snaps: <b>${pct(avgO)}</b></div>`+
  `<div class="wrap"><table><thead><tr>`+SHOW_S.map(GL).join("")+"</tr></thead><tbody>"+
  rs.map(r=>"<tr>"+SHOW_S.map(c=>{const v=r[sx[c]];const t=c.endsWith("_pct")?pct(v):(v==null?"":v);return `<td class="${TXT.has(c)?"l":""}">${t}</td>`}).join("")+"</tr>").join("")+"</tbody></table></div>";
}
const SHOW_P=["qtr","time","situation","yardline_100","air_yards","yards_gained","yards_after_catch","result","epa","desc"];
const PL={yardline_100:"yds to endzone",situation:"down & dist"};
const PLTXT=["time","situation","result","desc"];
const TG_COLS=["week","opponent_team","targets","receptions","receiving_yards","receiving_air_yards","target_share","air_yards_share","wopr"];
const gopen=new Set();
function playsFor(plays){
 if(!plays.length)return `<div class="sub">No targets in this game.</div>`;
 return `<div class="wrap"><table><thead><tr>`+SHOW_P.map(c=>`<th class="${PLTXT.includes(c)?"l":""}">${PL[c]||lab(c)}</th>`).join("")+"</tr></thead><tbody>"+
  plays.map(r=>"<tr>"+SHOW_P.map(c=>{
   if(c==="situation"){const d=r[px.down];return `<td class="l">${d==null?"":d+" & "+r[px.ydstogo]}</td>`}
   const v=r[px[c]];
   return `<td class="${PLTXT.includes(c)?"l":""}${v==null?" n":""}${c==="desc"?" desc":""}">${c==="epa"&&v!=null?v.toFixed(2):(v==null?"":v)}</td>`}).join("")+"</tr>").join("")+"</tbody></table></div>";
}
function playTable(p){
 const all=PLAYS.get(p.id)||[],byW=new Map();
 for(const r of all){if(!byW.has(r[px.week]))byW.set(r[px.week],[]);byW.get(r[px.week]).push(r)}
 let h=`<div class="sub">One row per game, from the season stat table (target share, WOPR). Click a game to see every target in it, play by play. Play-by-play counts can differ slightly from the stat table (penalties, 2-point tries).</div>`+
  `<div class="wrap"><table><thead><tr>`+TG_COLS.map(c=>`<th class="${TXT.has(c)?"l":""}">${lab(c)}</th>`).join("")+"<th>pbp targets</th></tr></thead><tbody>";
 for(const g of p.games){
  const w=g[ix.week],key=p.id+"|"+w,o=gopen.has(key),pl_=byW.get(w)||[];
  h+=`<tr class="g" data-key="${key}">`+TG_COLS.map((c,i)=>{const v=g[ix[c]];return `<td class="${TXT.has(c)?"l":""}${v==null?" n":""}">${i===0?(o?"▾ ":"▸ ")+v:fmt(v,c)}</td>`}).join("")+`<td>${pl_.length}</td></tr>`;
  if(o)h+=`<tr class="gd"><td colspan="${TG_COLS.length+1}">${playsFor(pl_)}</td></tr>`;
 }
 return h+"</tbody></table></div>";
}
function detail(p){
 const t=ptab.get(p.id)||"log";
 const tabs=[["log","Game log"],["snaps","Snap counts"],["plays","Targets (play-by-play)"]]
  .map(([k,n])=>`<button data-id="${p.id}" data-t="${k}" class="${k===t?"on":""}">${n}</button>`).join("");
 const body=t==="snaps"?snapTable(p):t==="plays"?playTable(p):logTable(p);
 return `<tr class="d"><td colspan="${TOP.length}"><div class="st">${tabs}</div>${body}</td></tr>`;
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
$("b").addEventListener("click",e=>{const b=e.target.closest(".st button");if(!b)return;ptab.set(b.dataset.id,b.dataset.t);draw()});
$("b").addEventListener("click",e=>{const tr=e.target.closest("tr.g");if(!tr)return;const k=tr.dataset.key;gopen.has(k)?gopen.delete(k):gopen.add(k);draw()});
run();
</script>
<script>
const TC=__TCOLS__, TR=__TROWS__, DIV=__DIVS__;
const tx=Object.fromEntries(TC.map((c,i)=>[c,i]));
const g=id=>document.getElementById(id);
const TG=new Map();
for(const r of TR){const t=r[tx.team];if(!TG.has(t))TG.set(t,[]);TG.get(t).push(r)}
const avg=(a,c)=>a.reduce((s,r)=>s+(r[tx[c]]||0),0)/a.length;
const sum=(a,c)=>a.reduce((s,r)=>s+(r[tx[c]]||0),0);
const TEAMS=[...TG.entries()].map(([team,gs])=>{
 gs.sort((a,b)=>a[tx.week]-b[tx.week]);
 const done=gs.filter(r=>r[tx.result]);
 const w=done.filter(r=>r[tx.result]==="W").length,l=done.filter(r=>r[tx.result]==="L").length,t=done.length-w-l;
 const n=done.length||1,d=done.length?done:gs;
 return {team,division:DIV[team]||"",gs,record:`${w}-${l}${t?"-"+t:""}`,wins:w,
  pf:sum(d,"pf")/n,pa:sum(d,"pa")/n,pass_yds:avg(d,"pass_yds"),rush_yds:avg(d,"rush_yds"),
  pass_yds_allowed:avg(d,"pass_yds_allowed"),rush_yds_allowed:avg(d,"rush_yds_allowed"),
  pass_epa:avg(d,"pass_epa"),rush_epa:avg(d,"rush_epa"),def_sacks:sum(d,"def_sacks"),def_int:sum(d,"def_int")}});
const TTOP=["team","division","record","wins","pf","pa","pass_yds","rush_yds","pass_yds_allowed","rush_yds_allowed","pass_epa","rush_epa","def_sacks","def_int"];
const TLAB={pf:"pts/g",pa:"pts allowed/g",pass_yds:"pass yds/g",rush_yds:"rush yds/g",pass_yds_allowed:"pass yds allowed/g",rush_yds_allowed:"rush yds allowed/g",pass_epa:"pass epa/g",rush_epa:"rush epa/g",def_sacks:"sacks",def_int:"def int"};
const SCHED=["week","gameday","gametime","home_away","opponent_team","result","pf","pa","spread","total_line","roof","pass_yds","rush_yds","pass_yds_allowed","rush_yds_allowed","pass_epa","rush_epa","def_sacks","def_int"];
const TTXT=new Set(["team","division","record","gameday","gametime","home_away","opponent_team","result","roof"]);
const tl=c=>TLAB[c]||c.replace(/_/g," ");
const f=(v,c)=>v==null?"":typeof v==="number"&&!Number.isInteger(v)?v.toFixed(c.includes("epa")?3:1):v;
g("tsub").textContent=TEAMS.length+" teams · click a team to see its schedule and game-by-game stats. Yards, points and EPA are per-game averages over played games; record, sacks and interceptions are totals. Spread is from the team's side (negative = favorite); line data is from nflverse's schedule.";
{const sel=g("tdiv");[...new Set(Object.values(DIV))].sort().forEach(d=>sel.add(new Option(d,d)))}
g("th").innerHTML="<tr>"+TTOP.map(c=>`<th data-c="${c}" class="${TTXT.has(c)?"l":""}">${tl(c)}</th>`).join("")+"</tr>";
let tsort="wins",tdesc=true;const topen=new Set();
function schedRows(t){
 const byWeek=new Map(t.gs.map(r=>[r[tx.week],r])),max=Math.max(...t.gs.map(r=>r[tx.week]));
 let h="";for(let w=1;w<=max;w++){const r=byWeek.get(w);
  h+=r?"<tr>"+SCHED.map(c=>{const v=r[tx[c]];return `<td class="${TTXT.has(c)?"l":""}${v==null?" n":""}">${c==="spread"&&v>0?"+"+v:f(v,c)}</td>`}).join("")+"</tr>"
     :`<tr><td>${w}</td><td class="l n" colspan="${SCHED.length-1}">BYE</td></tr>`}
 return h}
function tdraw(){
 const q=g("tq").value.toLowerCase(),d=g("tdiv").value;
 const v=TEAMS.filter(t=>(!q||t.team.toLowerCase().includes(q))&&(!d||t.division===d))
  .sort((a,b)=>{const x=a[tsort],y=b[tsort];return(x>y?1:x<y?-1:0)*(tdesc?-1:1)});
 g("tb").innerHTML=v.map(t=>{const o=topen.has(t.team);
  return `<tr class="p" data-id="${t.team}">`+TTOP.map(c=>`<td class="${TTXT.has(c)?"l":""}">${c==="team"?(o?"▾ ":"▸ ")+t.team:f(t[c],c)}</td>`).join("")+"</tr>"+
  (o?`<tr class="d"><td colspan="${TTOP.length}"><div class="wrap"><table><thead><tr>`+SCHED.map(c=>`<th class="${TTXT.has(c)?"l":""}">${tl(c)}</th>`).join("")+"</tr></thead><tbody>"+schedRows(t)+"</tbody></table></div></td></tr>":"")}).join("");
 document.querySelectorAll("#th th").forEach(h=>h.classList.toggle("s",h.dataset.c===tsort));
}
g("th").onclick=e=>{const c=e.target.dataset.c;if(!c)return;tdesc=c===tsort?!tdesc:!TTXT.has(c);tsort=c;tdraw()};
g("tb").onclick=e=>{const tr=e.target.closest("tr.p");if(!tr)return;const id=tr.dataset.id;topen.has(id)?topen.delete(id):topen.add(id);tdraw()};
["tq","tdiv"].forEach(id=>g(id).addEventListener("input",tdraw));
function tab(t){g("pv").hidden=t!=="p";g("tv").hidden=t!=="t";g("tab-p").classList.toggle("on",t==="p");g("tab-t").classList.toggle("on",t==="t")}
g("tab-p").onclick=()=>tab("p");g("tab-t").onclick=()=>tab("t");
tdraw();
</script></body></html>
"""


def build(season: int) -> Path:
    src = Path("data/raw") / str(season) / f"player_stats_week_reg_{season}.parquet"
    if not src.exists():
        raise FileNotFoundError(f"{src} not found; run nfl_pre_snap.ingest_player_stats and ingest_team_data first")
    df = pl.read_parquet(src).select(COLUMNS)
    rows = json.dumps(df.rows(), separators=(",", ":")).replace("</", "<\\/")
    sn, sn_unmapped = snaps_for_viewer(season)
    pl_rows = plays_for_viewer(season)
    print(f"snap rows: {sn.height} ({sn_unmapped} unmapped to a player id, dropped); target plays: {pl_rows.height}")
    tg = team_games(season)
    divs = {t: d for d, ts_ in DIVISIONS.items() for t in ts_}
    missing = set(tg["team"]) - set(divs)
    if missing:
        raise ValueError(f"teams missing from DIVISIONS: {sorted(missing)}")
    html = (
        TEMPLATE.replace("__SEASON__", str(season))
        .replace("__TCOLS__", json.dumps(TEAM_COLS))
        .replace("__TROWS__", json.dumps(tg.rows(), separators=(",", ":")))
        .replace("__DIVS__", json.dumps(divs))
        .replace("__SCOLS__", json.dumps(SNAP_COLS))
        .replace("__SROWS__", json.dumps(sn.rows(), separators=(",", ":")))
        .replace("__PCOLS__", json.dumps(PLAY_COLS))
        .replace("__PROWS__", json.dumps(pl_rows.rows(), separators=(",", ":")))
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
    webbrowser.open(out.resolve().as_uri())
    return 0


if __name__ == "__main__":
    sys.exit(main())
