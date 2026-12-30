# Data Notice

## Code license and data licenses

The licenses for PRESNAP's code are separate from the licenses for the data.

| Material | License |
| --- | --- |
| PRESNAP server code | [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE) |
| PRESNAP code samples and SDKs | [MIT License](LICENSE-MIT) |
| Third-party data served by PRESNAP | The license listed for each dataset below, mainly [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |

The AGPL-3.0 and MIT licenses do not cover or apply to the underlying data. If you self-host PRESNAP or redistribute its data, you must follow the data licenses. The `nflreadpy` loader is a separate project licensed under MIT.

The Courbe Sans font (`web/public/fonts/CourbeSans.otf.otf`) is also licensed separately, under its own [license](web/public/fonts/COURBE_SANS_LICENSE.txt). AGPL-3.0 does not cover it.

## Data source

PRESNAP data comes from [nflverse](https://nflverse.com/). Most nflverse data is available under the [Creative Commons Attribution 4.0 International license (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). This license allows commercial and noncommercial use if you give appropriate credit, link to the license and indicate any changes.

PRESNAP transforms and aggregates the source data into pregame research responses. We import the data with `nflreadpy`, store it in PostgreSQL, filter it by season and week, and calculate statistics, trends, comparisons and signals. These changes are made by PRESNAP. They are not made or reviewed by nflverse.

## Datasets used

| Dataset | Original source | License | How PRESNAP uses it |
| --- | --- | --- | --- |
| Players | nflverse players directory, which combines several ID sources | CC BY 4.0 | Identifies players. |
| Weekly player statistics | nflverse | CC BY 4.0 | Player game logs, totals and trends. |
| Weekly team statistics | nflverse | CC BY 4.0 | Defensive passing and rushing statistics. |
| Play-by-play | nflverse | CC BY 4.0 | Passing connections between quarterbacks and receivers. |
| Schedules | Maintained by Lee Sharpe, via nflverse | CC BY 4.0 | Seasons, game dates, opponents and results. |
| Snap counts | Pro Football Reference (PFR), via nflverse | CC BY 4.0 | Player appearances and teammates. |
| Rosters and weekly rosters | nflverse | CC BY 4.0 | Season and team assignments. |

Where a dataset above has no separate license, it is listed under nflverse's general CC BY 4.0 statement. See [nflverse data and licensing](https://nflverse.com/data.html#licensing) for nflverse's current terms.

## How to credit PRESNAP data

If you publish data or results from PRESNAP, credit nflverse and any original provider involved, include a link to the license, and say if you changed the data. You can use this attribution:

> Data from nflverse; snap counts from Pro Football Reference via nflverse; schedules maintained by Lee Sharpe via nflverse. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Transformed and aggregated by PRESNAP.

Do not suggest that nflverse, an original provider, the NFL or an NFL team endorses you or your application.

## Accuracy and coverage

nflverse and its providers make their data available without warranty. PRESNAP also provides its data without a guarantee of accuracy or completeness. Coverage varies by season. For example, snap counts start in 2013. nflverse may correct statistics after games, and PRESNAP includes those corrections when it next imports the data.

## Non-affiliation and trademarks

**PRESNAP is not affiliated with, endorsed by, or sponsored by the National Football League (NFL), any NFL club, or nflverse. All league, team, and third-party trademarks are the property of their respective owners.**

PRESNAP uses player and team names solely to identify them in research data. PRESNAP does not use NFL logos, NFL team logos or player photos. The Creative Commons licenses for the data do not grant rights to use these trademarks.

## Report an attribution or data concern

If you believe PRESNAP is missing or has incorrect attribution, has inaccurate data, or uses data it should not use, contact support@presnap.dev. Include the page or API request, the dataset or record involved, and a description of the concern.

You can also report a general data error through [GitHub issues](https://github.com/apleboat/nfl-pre-snap/issues).
