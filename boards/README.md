# Board files

Saved feed-system boards, one JSON per version. Load any of them in the board app: Board data tab, "Load pasted JSON" or "Or load a .json file".

## Naming

`YYYY-MM-DD_short-name_note.json`

- Date = the day the board was made or last changed.
- Never overwrite a file: a changed board gets a new dated file, and a row in the log below.

## Log (newest first)

| File | Parts / lines | What it is | Source |
| --- | --- | --- | --- |
| 2026-12-19_feed-build-v2_user-before-rv5-superlok.json | 101 / 100 | The user's saved board before RV-5 also became the Superlok SRVH-MF-4N-S316 + purple spring, set 1,150 psig (was Generant HPRV-250B-V-1150). | Live board db boards/main v262 |
| 2026-12-19_feed-build-v2_user-before-rv3-superlok.json | 101 / 100 | The user's saved board before RV-3 became the Superlok SRVH-MF-4N-S316 + purple spring, set 1,150 psig (was Generant HPRV-250B-V-1150; RV-5 stays Generant). | Live board db boards/main v261 |
| 2026-12-19_feed-build-v2_user-before-filter-close-couple.json | 102 / 101 | The user's saved board before the ethanol filter outlet was close-coupled to MV-F with a Superlok IHN-4N hex nipple (outlet SMC 4-4N and MV-F inlet SMC 4-4N m69a removed). | Live board db boards/main v243 |
| 2026-12-19_feed-build-v2_user-before-ethanol-filter.json | 100 / 99 | The user's saved board before the ethanol filter became McMaster 9800K51 40 µm (FKM) with two SMC 4-4N adapters (was Swagelok SS-4F-7). | Live board db boards/main v241 |
| 2026-12-18_feed-build-v2_saved-0551utc.json | 100 / 99 | Snapshot of the live board as saved 2026-12-18 05:51 UTC (db boards/main v196), saved on hmz's request: 9 groups, Harris R1, Smith R2 + AW-427, Parker PV-F, all sheet links. | Live board db boards/main v196 |
| 2026-12-18_feed-build-v2_user-before-r2-smith.json | 100 / 99 | The user's saved board before R2 became the Smith 30-150-580 (5/8-18 UNF outlet, adapter not picked; row 9a marked fallback only). | Live board db boards/main v146 |
| 2026-12-17_feed-build-v2_user-before-cvo-restore.json | 99 / 97 | The user's saved board at 02:55 UTC, with CV-O deleted, just before CV-O (25 psi) was put back and R1 set to ~991. | Live board db boards/main v126 |
| 2026-12-17_feed-build-v2_grouped.json | 100 / 99 | The user's saved board with 9 groups (N2 supply, N2O pressurant, N2O run tank, N2O fill, N2O post-tank, ethanol pressurant, ethanol run tank, ethanol post-tank, valve gas); sections moved as blocks so no box overlaps, injectors moved to the end of each liquid line. | Live board db boards/main v118 |
| 2026-12-17_feed-build-v2_user-before-groups.json | 100 / 99 | The user's saved board just before the groups were added. | Also in db boards/backup-before-groups-2026-12-17 |
| 2026-12-17_feed-build-v2_r1-harris-8700.json | 100 / 99 | Latest, on the live board. R1 = Harris 8700 (0-2,500 out, 3,000 in, 1/4 FNPT out, Cv 0.08, used eBay $224.96) with one SMC 4-4N-S316 into the RV-1 tee (flare adapter, SFC and F1 tag gone). Includes the COLIBYOU kit, RX WELD 0-800 R2 and stainless row 3 cross. | Repo 46ca2ec, PR 6. Board version 1797473136-f182. |
| 2026-12-17_feed-build-v2_r2-cga-kit.json | 101 / 100 | Adds to the R1 JZWELD file: rows 1a/1b = COLIBYOU 5685 CGA-580 nut + 3 in nipple kit; R2 = RX WELD 0-800 (20220613NR), 0-650 psig out, built-in relief does not replace RV-2. | Repo PR 6. Superseded by the Harris 8700 file. |
| 2026-12-17_feed-build-v2_r1-jzweld.json | 101 / 100 | Same as the v2 schematic, with R1 = JZWELD 0-4,500 psig out (6,000 psig CGA-580 inlet, flare angle unconfirmed, set ~966) and the row 3 N2 cross back to stainless 5652-04-04-04-04-SS. | Repo commit 670676d, PR 6. Superseded by the Harris 8700 file. |
| 2026-12-17_feed-build-v1_user-layout-live.json | 38 / 39 | Copy of what the live board held on 2026-12-17 00:01 UTC: the v1 build with hmz's rearranged layout and N2 cylinder rated 3,000 psig. Kept so nothing is lost when v2 goes back on. | Live board db, boards/main version 97 |
| 2026-12-16_feed-build-v2_full-schematic.json | 101 / 100 | Full schematic from the 2026-12-16 spec: N2 supply, both legs with check valves, run tanks with tank-top and tank-bottom sets, N2O fill set, liquid lines to the injector (two sides), valve gas, instruments. Tags, sheet refs, set points, NC/NO. TBD where the spec says TBD. No purge. | Repo `seed/feed-build-2026-12-16.json` (generator `seed/feed-build-v2.mjs`), PR 6. Was shipped to the board 2026-12-16; an older open tab saved the v1 board back over it on 2026-12-17. |
| 2026-12-15_feed-build-v1_to-tanks.json | 38 / 39 | N2 cylinder to both run tanks plus valve gas, from the "$4k build" sheet. No injectors, no tube walls or lengths, 3 parts with ports not specified. | Repo `seed/feed-build-v1.json`, PR 6 branch `claude/build-test-run` |
| 2026-12-14_gas-side-seed_v0.3.json | 9 / 4 | First seed: gas-side parts from the build chat. | Repo `seed/my-build.json` on main |

