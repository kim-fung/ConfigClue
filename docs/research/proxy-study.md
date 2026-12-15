# Can a reader identify what changed?

**Historical evidence.** These alpha and RC1 exercises preceded ConfigClue
`0.2.0-rc.2`. The results, timings and digests belong to those builds, not
the renamed CLI. Use the [current ConfigClue walkthrough](cases.md) for a
new run, or the pinned versions below to reconstruct the old inputs.

**2026-12-14, agent proxies only.** Ten independent runtime agents each
interpreted one pair of real, synthetic CLI reports. **10/10** identified
the changed provider and a correct, evidenced difference in under two
minutes. **0/10** attributed a change to the unchanged provider. The most
actionable problem: two readers reported that a four-source instruction
summary named only three sources, even in verbose mode. The
[targeted RC recheck](#targeted-rc-recheck) verified the verbose fix.
In a [later compact-only check](#nearest-source-in-default-output), two
new readers identified the changed filename without expanding the report.

This meets the **7/10 proxy reading target**, not a human usability gate.
The agents did not install the tool, choose a command or troubleshoot a
real checkout. All ten said they would use the report again. **No repeat
task reached those readers**, so retention was not measured. The
[human protocol](comparison.md#no-contact-usability-protocol)
and its 5/10 retention threshold remain separate and untested.

## Procedure

1. Use the [1dea79f alpha](https://github.com/kimttfung/ConfigClue/commit/1dea79fe29f30e2297b838a6566540e9074ffb3e)
   CLI modules in the `78a003f` checkout, Windows, Node 24.22.3. The sorted
   module digest before and after capture matched the [guarded comparison](comparison.md#what-was-actually-compared):
   `0ac37ce196806ce906945a4fd2d672ec10f65dc07f9d0fb99cff85bd42f5384c`.
   These were checkout builds, not a separate test of the staged archive.
2. Prepare 10 A/B pairs with one controlled change each, five changes
   per provider. Freeze the expected direction and unchanged side before
   dispatch. Capture text from **22 actual CLI processes** with the
   [fixture procedure](cases.md#reconstructing-the-corpus) and
   [alpha Node guard](https://github.com/kimttfung/ConfigClue/blob/1dea79fe29f30e2297b838a6566540e9074ffb3e/tests/acceptance/guard.cjs), no real user inputs,
   subprocesses from the scanner, vendor launches or network calls. Require
   guard ready/read markers only, exit 0 or 1, empty stderr and no synthetic
   payload or temporary-root marker in stdout. No guard failures observed.
3. Give each of ten fresh runtime subagents only one numbered text packet,
   in parallel. They were told not to inspect the repository, fixtures,
   documentation, other answers or anything outside the packet, and not
   to execute displayed commands. Neither the change, expected side, case
   key, grading rule nor a sample answer was supplied. This is prompt-level
   blinding, not a test of access controls or independent human judgment.
4. Ask: **"Compare A to B for a teammate switching assistants. What, if
   anything, is the most surprising meaningful change?"** Require a first
   diagnosis with concrete evidence, followed by a brief explanation of
   each side and remaining uncertainty. Ask whether they would reuse the
   report or check files directly, why, and for one friction point if any.
   No hints, retries, replacements or interviewer corrections.
5. Use two UTC clock readings reported by each agent. The first immediately
   preceded reading the packet. The second was taken with the first diagnosis
   already written into the timestamp call's description (100-character
   maximum). Elapsed time includes file read, tool round trip, scheduling
   and inference. It excludes dispatch, fixture generation, CLI runtime and
   final prose. These are agent-reported tool timestamps, not independently
   instrumented human time-to-insight measurements. Median **5,031 ms**;
   range **4,802-5,391 ms**.

**Scoring.** Count a hit if the first diagnosis named the right provider,
meaningful change and supporting report evidence without asserting a live
outcome, and the clock interval was below 120,000 ms. Check locations,
counts or source identities against the packet. A control false positive
means claiming a behavioral change on the other, unchanged side, not a
renumbered alias. Every final answer also identified the unchanged side
and qualified runtime uncertainty. No unsupported runtime claims were
identified in these ten responses. This does **not** estimate the scanner's
false-positive rate: there were no entirely unchanged pairs or real users,
all tasks used verbose output, and agents can share model biases. The
same agent designed and scored the cases; no second adjudicator.

## Trial ledger

Each row records the first insight in condensed form, not a quotation.
The provider not named in the change column was the control. `ms` is
elapsed time, not a benchmark of the CLI.

| ID | Input A to B | First insight and evidence | ms | Reported friction |
| --- | --- | --- | ---: | --- |
| 01 | F01 without local settings to original | Claude local `opus` at 2:3 displaces shared `sonnet` | 5030 | Source IDs move |
| 02 | F02 with target to same CWD without target | Claude conditional guidance drops from 14 to 0 bytes | 4802 | Four counted, three listed |
| 03 | F04 to adding root `CLAUDE.local.md` | Claude conditional `AGENTS.md` becomes local startup guidance | 4962 | Equal counts conceal different activation |
| 04 | F05 without personal Claude skill to original | Claude personal skill hidden from menu shadows the project copy | 4983 | Source IDs move |
| 05 | F06 to disabling the user path exception | Codex project skill `codex4` disabled; one candidate becomes zero | 4921 | Opaque skill ID |
| 06 | F07, project cap 5 to 8 bytes | Codex restores two downstream contributions; startup grows 18 to 21 bytes | 5059 | Four counted, three listed |
| 07 | F09, explicit trust to explicit distrust | Codex excludes project sources, leaving only user-side inputs | 5194 | Trust reason at footer |
| 08 | F11 without Codex `enabled` to original | Codex MCP candidate at 1:1 becomes disabled, not absent | 5197 | Same number of findings |
| 09 | F13 to replacing only local JSON with F01's | Claude selects local `opus` at 2:3 instead of leaving the model unknown | 5032 | Three findings before and after |
| 10 | F14 to adding only Codex skill description | Codex metadata error AL3101 becomes a candidate at 2:1 | 5391 | Opaque skill names |

For audit, the reported start/end millisecond offsets within the same
UTC minute (2026-12-15 00:37, the previous day in Pacific time), in ID order:
`44857/49887`, `44376/49178`, `44736/49698`, `44489/49472`, `44234/49155`,
`44640/49699`, `43961/49155`, `44562/49759`, `44712/49744`, `44321/49712`.

## Reconstruct the reading packets

Use the [unchanged synthetic manifest](cases.json) at `1dea79f` and the
same fresh synthetic roots, native-path substitutions, opt-in user cases,
read-only permissions and API guard as the
[alpha replay](https://github.com/kimttfung/ConfigClue/blob/1dea79fe29f30e2297b838a6566540e9074ffb3e/docs/research/replay.mjs).
Start each variant from the specified base fixture. Omit rather than empty
a removed file. In 03 the added text is `Local notes.\n`; in 05 change the user
`enabled = true` to `false`; in 08 remove `enabled = false\n` only. In 10
insert `description: Outline a document.\n` immediately after `name: outline\n`.
Use the recorded CWD for both sides. Do not grant a real workspace trust.

For each variant capture `configclue compare --agents claude,codex` followed
by `--include-user` if the case has home inputs, `--target sub/item.txt`
only for 02 A, then `--verbose`. For 01 only, append a second capture of
`configclue explain setting:model --agent claude`. Use the built local Node
entry point, not a registry command. Pipe stdout, no TTY. For each side
append `\n=== A ===\n` or `\n=== B ===\n`, then each command as displayed
above, one LF, then its unedited stdout including its final LF. No labels
other than A/B and the command lines. **For the historical hashes only**,
use the original alpha build and its command prefix `agentlens` instead
of `configclue`. A renamed build will produce different packet bytes.

First 16 hex digits of SHA-256 of each **synthetic packet only**, UTF-8,
in trial order. These identify the inputs, not the agents or their responses.

```text
01 157b6bd6a128029d    06 fde44c77bffc58ec
02 f82d51e7aa85a1a6    07 c58ae944036f62fb
03 7343768384c408db    08 fbe839cd6d5a882c
04 a49d9eeab6c2244c    09 01f5b1c93493d127
05 9557a9528fdce6a8    10 50d72076391b2bbc
```

## Targeted RC recheck

This was a **CLI output check**, not another blind study. On 2026-12-14 an
intermediate `0.2.0-rc.1` build (module digest prefix `ee6b65df`) first
reported unsafe inputs on fresh Windows fixtures. On 10/10 new synthetic
files, the path and just-opened descriptor differed in `ctimeMs` alone
among the compared metadata; 0/10 differed on a second open. This explains
why testing only an already-read tree could miss the issue. These are
filesystem observations, not ten more agent trials.

After the file check changed, each of the following ran in **two separate
fresh trees**, once with default text and once with `--verbose`. All 8/8
guarded invocations reported complete coverage for the declared scope on
build `7eee61af`. When the trust label changed, all 8/8 did again on
`0.2.0-rc.1`, CLI module digest
`cba710968ecea1117fb2cc8b330073e19cccf8de4970636fc6dad90eeabf29b2`.
The table records the latter working build, not a signed or installed release.

| Packet | Observed in the revised output |
| --- | --- |
| 02 A | Claude's default list names three sources and says `+1 more; use --verbose`. Verbose includes the fourth, the level-2 `CLAUDE.md`. |
| 06 B | Same omission notice for Codex; verbose lists the global file and all three project files. |
| 05 B | Both Codex skills are disabled. Verbose links the two decisions to user configuration at 1:1 and 4:1 instead of just a shared location. |
| 07 B | Codex still shows 14 startup bytes. Both modes now state the untrusted-project exclusion beside the instruction counts instead of only below the comparison. |

## Separate RC view choice

The ten original readers ran synchronously and could not receive follow-up
messages. Four fresh agents were offered a local runner that would record
their first action and answer in temporary storage. **4/4 declined before
opening it** because of its write requirement; the runner recorded no task
starts for those slots. There were zero participants to score for voluntary
CLI execution. These are protocol failures, not incorrect diagnoses, choices
against the product or evidence of retention.

**Narrower read-only test:** two other fresh agents saw default `compare`
output for A and B from the frozen `cba71096` build. Each could read one
additional artifact: the guarded verbose output or a manual listing of the
same synthetic file paths and bodies. Option order was reversed between
readers. Each file ended with a distinct random view receipt. Readers
returned the matching receipts, so this measures actual report access,
not just a vote. The facilitator ran the CLI, not the readers. No original
reader was retested, and no results were pooled.

**Control and task.** In a simulated trusted Git checkout, launch from
`repo/area/pkg/ui`. At the four directories from root to launch, put
`CLAUDE.md` with `Use outline N.\n` and `AGENTS.md` with `Use heading N.\n`
for depth N = 0, 1, 2, 3. Only A also has `AGENTS.override.md` at the leaf
with `Use heading X.\n`. Ask which startup filenames differ, the four counts
and both leaf names per provider. Keep filenames and the answer key out of
the task prompt. Run `compare --agents claude,codex` with and without
`--verbose` under the same guards. The default A and B outputs were identical:
four sources and 60 startup bytes per side, with one source explicitly omitted.

| Reader | Option shown first | View actually read | Start/end Unix ms | Result |
| --- | --- | --- | --- | --- |
| L | Verbose | Verbose (`54a85731`) | 1797295628139 / 1797295638262 | All counts and leaf names correct |
| R | Manual | Verbose (`c171e249`) | 1797295628101 / 1797295638224 | All counts and leaf names correct |

**2/2 chose the verbose capture**, citing selection rather than mere file
presence. Both identified Codex's change from `AGENTS.override.md` to
`AGENTS.md` and unchanged `CLAUDE.md` for Claude. **0/2** falsely reported
a change to the control. Both clock intervals were 10,123 ms, including
tool calls and reading, excluding report generation. Both noted that the
summary disclosed an omission but not the differing leaf. No one chose the
manual view, so there is **no measured advantage over manual inspection**.

## Nearest source in default output

**Follow-up, 2026-12-14.** The later `0.2.0-rc.1` working build (module digest
`2850a033d3de54667fc5ce794dc3344995140a86ec5eb5ad86368d6e0f18fd07`)
now shows the first two sources, `... (+1 more)`, and the level-3 source
for each provider on the same four-level case. Four fresh guarded captures
(A and B, default and verbose) all showed the correct leaf; verbose also
named level 2. Both providers still had four sources and 60 startup bytes.
Unlike the `cba71096` summaries, the default reports alone now show the
Codex filename change.

Two new blind readers received **only** that default pair (packet SHA-256
`4c5a83d4857eb257f2d87437604bc3434213ff726b3227d8dedf1ee64fa42229`).
**2/2** correctly named both Codex files, the unchanged Claude file and
all four counts; **0/2** reported a false change to Claude. Both qualified
runtime uncertainty. Reported UTC clock pairs in Unix milliseconds were
`1797295986094/1797295990627` (4,533 ms) and `1797295986417/1797295991726`
(5,309 ms). There was no expansion choice here, so neither the timings nor
the choices are comparable to the two-view exercise. This verifies that
the evidence was visible on this case, not a general usability gain.

**Still open:** explain which aliases are report-local without exposing
names. In 03/08/09, a total alone is insufficient; keep activation,
disabled counts and severity visible. None of these exercises establishes
human adoption or repeat use.
