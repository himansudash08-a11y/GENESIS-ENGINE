# Scenarios and the script console

Genesis Engine can run small **scripts** and **scenario files**, so you can define your own universes, guided demos and challenges. Open them from **Explore → Script console & scenarios** (or search "script" with Ctrl+K).

Scripts can only use the commands below. They cannot run JavaScript, load files or reach the network, so opening someone else's scenario is safe.

## Script language

There is one command per line. Text after `#` is a comment. Commands are case-insensitive.

| Command | Meaning |
|---|---|
| `set <param> <value>` | Change a parameter without rebuilding. Parameters: `Om`, `Ob`, `OL`, `H0`, `sigma8`, `ns`, `w`, `dm` (`cdm`/`wdm`/`mond`), `seed`, `wdmKeV`, `mondA0`, `nPart`. Most need a `rebuild` to take effect from the Big Bang. |
| `rebuild` | Rebuild the universe from the Big Bang with the current parameters. Waits until it is ready. |
| `play` / `pause` | Start or stop time. |
| `goto <a>` | Evolve (or rewind and re-evolve) to scale factor *a* (0.02–3). `goto 1` means today. |
| `goto z=<z>` | The same, by redshift. `goto z=3` means *a* = 0.25. |
| `wait <seconds>` | Pause the script (at most 60 s). |
| `say <text>` | Show a message on screen and in the log. |
| `blackhole <mass>` | Drop a black hole of *mass* M☉/h at the box centre. |
| `blackhole <x> <y> <z> <mass>` | The same at position (x, y, z), each between 0 and 1. |
| `darkenergy <amount>` | Inject extra dark energy (the God Tools control). |
| `collide` | Launch the two most massive halos at each other. |
| `halos` | Run the halo finder and log how many halos it found. |
| `camera <x> <y> <z>` | Move the camera (scene units = Mpc/h, box centred on 0). |
| `open <panel>` | Open a panel by command id: `graphs`, `fate`, `cmbbox`, `gw`, `lens`, `hr`, `exo`, `collide`, `powers`, `learn`, `daily`, `achievements`, `saves`, `campath`, `photo`, … |

Errors are reported with line numbers, and nothing runs until the whole script parses.

### Example

```
# What does a Big Rip look like from inside the box?
set w -1.6
set seed rip-demo
rebuild
say Phantom dark energy: w = -1.6
goto 1
open fate
goto 3
say Structure growth has frozen.
```

## Scenario files (JSON)

A scenario bundles parameters, a script, an optional goal and optional locks:

```json
{
  "kind": "genesis-scenario",
  "v": 1,
  "title": "Twice the dark energy",
  "description": "ΩΛ doubled. How old is this universe?",
  "params": { "Om": 0.31, "OL": 1.38 },
  "script": ["rebuild", "goto 1", "say Expansion accelerated early in this universe."],
  "goal": { "kind": "age", "target": 16, "tolerance": 0.5, "text": "Tune H0 so this universe is 16 ± 0.5 Gyr old." },
  "lock": ["Om"]
}
```

| Field | Required | Notes |
|---|---|---|
| `kind` | yes | Must be `"genesis-scenario"`. |
| `v` | no | Format version, currently 1. |
| `title` | no | Up to 80 characters. |
| `description` | no | Up to 1000 characters. |
| `params` | no | Any simulation parameters. Values are clamped to the same safe ranges as the URL (for example Ωm ≤ 3). Unknown keys are ignored. |
| `script` | no | A string, or an array of lines, in the script language above. If it is missing, the scenario just rebuilds. |
| `goal` | no | `kind` is `age` (Gyr), `clump` (σδ today) or `halos` (count today). It needs a numeric `target` and a positive `tolerance`. The console reports the current value after the run. |
| `lock` | no | Parameter names to lock when the scenario is turned into a classroom link. |

Paste the JSON into the console and press **Run**, or save it with **Save as file** and share the file.

## Classroom links

**Explore → Classroom link (teachers)** puts the current universe, a title, instructions, the locked parameters and an optional panel into a URL (`?class=…`). Students who open it get exactly that universe. Any attempt to change a locked parameter is refused with a friendly message, and **Leave classroom** returns to normal mode. There are no accounts and no server: everything is inside the link.

## Daily challenge

The daily challenge is generated from the local date (seed `daily-YYYY-MM-DD`), so everyone gets the same universe and goal on the same day. Results are measured from your own simulation and shared only by copying text or saving a PNG card.

## Where the logic lives

All parsing and scoring is in `src/v2/game.ts` and covered by `tests/v2-phase4.test.ts`.
