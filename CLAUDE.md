# Standing instructions for this repo

## Deploy policy: preview first, main only with her approval
Direct teacher rule (2026-10-27): "have edits push to preview edit link rather than main. i will approve main pushes to allow students to play freely". This overrides the earlier per-change merge habit (most recent instruction always wins).

Habit now: commit and push every change to `claude/new-session-nwv821` only (`git push -u origin claude/new-session-nwv821`). Vercel builds a preview of that branch, which is her edit/test link. **Never merge into `main` or push `main` until she approves** (for example "approve", "push to main", "ship it"); then merge the whole branch into `main` in one go:
```
git fetch origin main && git checkout main && git merge --ff-only origin/main \
  && git merge claude/new-session-nwv821 -m "Merge claude/new-session-nwv821: <summary>" \
  && git push origin main && git checkout claude/new-session-nwv821
```
Every report says which items are on the preview and waiting for her approval to go to main.

**One preview link only** (direct teacher rule, 2026-12-16: "after everything is pushed to main, make only one preview link moving forward"): push only `claude/new-session-nwv821` and `main`, whatever branch a session is told to use. `vercel.json`'s `ignoreCommand` skips Vercel builds for every other branch, and any other `claude/*` branch on GitHub gets deleted once its work is in main.

Preview link (the branch alias, always the newest push): https://independent-work-dashboard-git-cl-43837b-vermontliteracynetwork.vercel.app (it uses the same live data as production).

Production (students): https://independent-work-dashboard.vercel.app (changes only when she approves).

## GitHub: always the vermontliteracynetwork repository
Direct teacher rule (2026-12-16): "always connect to the vermontliteracynetwork github for the dashboard". The dashboard's only GitHub home is `vermontliteracynetwork/Dashboard` (remote `origin`, https://github.com/vermontliteracynetwork/Dashboard). Clone, fetch and push only there; never another account or fork. If a push is refused (for example error 403), retry a few times, then ask her to reconnect GitHub at https://claude.ai/connect-github.

## The development plan is the bible
`docs/DEVELOPMENT_PLAN.md` is the single living record of the whole platform: every shipped feature (game, educational, ABA/SEL, platform/other), the open backlog, and future plans. Keep it accurate and comprehensive as part of every change, not as a separate task. See `.claude/agents/claudia.md` for the full standard she reviews against, including the Intake Protocol for routing teacher feedback (praise, change requests, student-relayed ideas, half-formed ideas) into the plan so nothing goes undeveloped.

**Direct standing rule (2026-09-30): the dev plan updates every time `main` gets pushed to, no exceptions.** (Since 2026-10-27 this applies to every push to the preview branch too.) Every push carries a `docs/DEVELOPMENT_PLAN.md` update in the same commit (or the immediately preceding one in the same push), covering:
- **What just shipped** — folded into Part A (or the relevant Part B entry marked done), not left only in the commit message.
- **What's in progress / ongoing** — anything mid-build gets a real status note (not silently omitted) so the next session or the teacher can see exactly where it stands, not just what's finished.
- **Every idea she says** — the moment she raises a new idea, a change request, a half-formed thought, or feedback (praise or otherwise) about any future development, it goes into the dev plan that same turn, via Claudia's Intake Protocol if it needs shaping, or directly if it's already concrete. Never hold an idea in conversation only, waiting for "later" — if it's not in the dev plan, it doesn't exist for planning purposes.
This is not a separate pass to remember to do — treat "did the dev plan update ship in this push" as part of "is this change done," the same way `tsc`/`build` verification already is.

## Build Queue: always add, always work through it
Direct teacher rule (2026-10-09): "claudia, continue with all queued items, always add items to a queue list and work through them until completed". The list is `docs/DEVELOPMENT_PLAN.md` → "🧱 BUILD QUEUE". Every new request, idea or "queue:" message goes on it the same turn. Work top to bottom, ship each item on its own (dev plan + What's New + push to the preview branch; main only after her approval), move it to Done with the date, then start the next without waiting to be asked. Items that need her answer move to "Waiting on the teacher" instead of blocking the line.

### Live Build Queue page
Direct teacher rule (2026-10-15): "keep queue updted and presentable to me so i can keep track". After every push (preview branch or `main`), run `python3 scripts/build-queue-page.py <scratchpad>/build-queue.html` and republish it to her Build Queue artifact (https://claude.ai/artifact/Xj955Dv7fySwuXA4emGxAe; from a new session pass that URL as `url`). It reads the BUILD QUEUE section, so keep each item's status words (QUEUED, IN PROGRESS, WAITING ON THE TEACHER, SHIPPED/DONE/DELIVERED/ANSWERED with the date) accurate.

### Queue checklist in every chat reply
Direct teacher rule (2026-10-20): "Always keep a queue visable in this chat (checklist style)." Repeated 2026-10-20: "always show me the active ongoing queue here like you did last thursday": also show the checklist in mid-work status notes, not only the final report. And: "not a list that i have to request, but a queue that is continuous": keep every open queue item in the session task list (TaskCreate/TaskUpdate), which stays visible in chat; mark each in progress when starting and completed when shipped, and add new requests to it the moment they arrive. Every final report ends with a `## Queue` checklist: `- [x]` for items shipped this session, `- [ ]` for in progress, queued and waiting on her (with queue number and a few words of status).

### Rounds: review, then start the next one
Direct teacher rule (2026-12-16): "set a rule that after each round of updates, review and start the next one". When the queue is worked in rounds, finish a round, review it (tsc, build, a browser check of each item, dev plan and What's New current, the Build Queue page updated), ship it, then start the next round right away without waiting to be asked. Stop only for an item that needs her answer (move it to Waiting on the teacher) or when every round is done.

### Rapid-fire requests: log first, then work in order
Direct teacher rule (2026-10-14): "make sure you add a comprehensive queue expectation. when i rapid fire reuqests to you, its improtant you keep them in order and continue working through them without forgetting or bipassing anything". When messages arrive while work is in progress (including mid-turn), the very next action is to add each one to the BUILD QUEUE in the dev plan, verbatim, numbered in the order received, marked "queued" or "in progress", before writing more code. Then finish the item in hand, ship it, and take the next queued item in order. Never merge two requests into one unless they are about the same thing (and then quote both). Before every final report, re-read the queue: every item she sent this session must be Done, In progress with a status note, or Waiting on the teacher with the exact question. The final report lists anything not finished as **Not done** with its queue number.

## Only the Symbolic Grammar Engine is shared
Direct teacher rule (2026-11-18): "The engine for the kids' dashboard should be completely different than the literacy manipulatives app. The only thing that should be shared between them is the symbolic grammar engine, because that is a curriculum that I'm building that will fuel both of the programs." The engine (`symbolic-grammar-engine` in package.json) holds her curriculum only: grammar and tense symbols, her symbol sentence deck, the master formula list and formula codes, and the rules for reading a word's job. Everything else here (games, Grammar Gus, the Dictionary and Thesaurus, pictures, question sets, word lists) is the dashboard's own. Never copy code from Literacy Manipulatives into this repo, and never put dashboard code into the engine; a curriculum change goes into the engine and both programs pick it up from there.

## Literacy Manipulatives main pushes come here too
Direct teacher rule (2026-11-18): "always push to independent dash when pushed to main". Every time Literacy Manipulatives (`vermontliteracynetwork/literacy-manipulatives`) is pushed to `main`, the same turn: add a What's New entry here if students would notice it, add or update a dev plan item saying what reached the Computer's Literacy Manipulatives app, then push the dashboard to `main` (this rule is her approval for these sync pushes). If the preview branch has other items still waiting for her OK, make the sync commit on a branch from `main` instead, so only the sync goes to main. Republish the Build Queue page after.

## Dictionary/Thesaurus living doc
Direct teacher rule (2026-11-11): "lets keep one doc going for the Dictionary/Thesaurus". `docs/DICTIONARY_THESAURUS.md` (with a regenerated PDF) covers the silly dashboard version, notes for Literacy Manipulatives and the Symbolic Grammar curriculum, and a running list of commercial-friendly features and logic engines for a future public version. Every Dictionary, Thesaurus or word type engine (`src/lib/wordTypes.ts`) change updates it in the same push, and every new idea she gives for them goes in it.

## Keep the student-facing What's New book current
`src/lib/changelog.ts`'s `CHANGELOG_ENTRIES` is the "what's new" page-turning book shown to students, and it must stay comprehensive: whenever a change ships that a student would actually notice or use (not a Build Mode tooling fix, not a backend/teacher-only change), add a plain-language entry as part of that same change, same habit as the dev plan above. Newest first, today's date, short id, no em dashes (see Copy below). A behind-the-scenes policy change (like pausing a system) isn't "what's new" to celebrate and doesn't belong here.

## Before shipping
Run `npx tsc --noEmit -p tsconfig.app.json` and `npm run build` once at the end of a batch of changes. (The bare `npx tsc --noEmit` checks nothing here: the root tsconfig only lists references.) Fix anything they catch before committing.

## Quiet build
No narration between tool calls. Final message is a short `## Done` / `## Test in this order` report only. See the quiet-build skill for the full rule.

## Copy
No em dashes anywhere in student- or teacher-facing text.
Few emojis (direct teacher rule, 2026-11-03: "Remove emojis. They are clutter and unnecessary" for the teacher views, then "lessen use of emojis"): none in teacher views; on student screens only where an emoji is the clearest picture (the 🔊 read-aloud button, a game's own icon), never as decoration on labels, buttons, headings or tips.
Grammar words (direct teacher rule, 2026-10-07): always say "capital letter" and "punctuation", never "big letter" or "stop mark". Always say past, present and future for time, never "yesterday", "now" or "tomorrow".

## Grammar Gus: play first, grammar inside
Direct teacher rules (2026-10-07): the Workboard is "a sandbox style for the kids to play around with grammar in the same STEAM style way they like to play other games, with hidden grammar concepts", and "the animations (like steam coming from pipes if the machine is running, gears whirring and twisting), sound effects, and other ui features should be added whenever possible to increase engagement." Also direct (2026-10-07): "usable and functionality is the priority", and nothing may overlap the machine (text, buttons, panels). On every Gus change, look for a chance to add motion, sound or a playful touch (calm mode and reduced motion still them), and give every new fun part a real grammar job.

## File deliverables
Whenever handing the teacher a `.md` file (a dev log, a doc, a summary), convert it to PDF and give her that instead of raw markdown.

## Text to speech on every screen
Direct teacher rule (2026-10-12): "Ensure that every screen has a text-to-speech option. For storytelling games like Rescue Shelter, ensure that text-to-speech is the default." Every student screen gets a 🔊 Listen for its text (QuestionScreen already has one); story games read their story lines aloud on their own, with a 🔊/🔇 toggle. Direct teacher rule (2026-10-15, "remove listen button entirely"): there is no floating 🔊 Listen circle any more; text to speech lives in each screen's own 🔊 buttons and read-aloud.

## Human voices only
Direct teacher rule (2026-10-12): "tts voices need to be completely human, no more robot sounds". Every read-aloud goes through `speak()` in `src/components/ReadAloud.tsx`, which plays a real neural voice from `api/tts.ts` (needs `OPENAI_API_KEY` in Vercel) and falls back to the most human device voice (`pickHumanVoice`, never the novelty voices, no big pitch shifts). New characters get a `cloud` voice key in `src/lib/npcVoices.ts`; never call `speechSynthesis` directly in new code.

## Teacher pages are laptop first
Direct teacher rule (2026-11-03): "Teacher pages should always be optimized for a laptop webpage". Teacher screens (Build Mode, Academics, question sets, reports) are designed for a laptop browser: use the full width of the window, mouse and keyboard friendly, compact rather than tablet sized, and simple (one clear thing at a time, explanations in hover text or an ⓘ).

## iPad is the priority device for every student view
Direct, standing teacher instruction: her students use iPads. Every student-facing screen, view, and display (Town Square, Build Mode-adjacent student surfaces, task/quiz UIs, the computer desktop, all of it) must be optimized for iPad first, not just "also work" on it — touch targets, layout at iPad viewport sizes (both orientations), no hover-only affordances, no interactions that assume a mouse or physical keyboard. Claudia's review checklist (`.claude/agents/claudia.md`) treats this as non-negotiable on every review of student-facing work, same tier as the other pass/fail visual standards. Apply this on every change to a student view, not just when explicitly asked.

## One main menu, no floating circles
Direct teacher rule (2026-10-15): "there should be one menu icon (the main menu) not a million small circles. main menu should open things like report and streak. main menu should be moveable like the streak icon." Every student screen has exactly one floating button, the ☰ main menu (`src/components/MainMenu.tsx`), which students can drag anywhere. Report (Azalea), My Streak, Town Square, Computer, Arcade and Piggy Bank are in it; a screen adds its own items (Help, What now?, My Tools, Town Square's map...) with `MenuItems` from `src/lib/mainMenu.ts`. Never add a new floating corner button; add a menu item instead.

## Assessments: one answer per question
Direct teacher rule (2026-12-01, Build Queue 833): "in assessment mode, do not EVER allow students to click on answer and if they got it incorrect, be able to click other answers. They have ONE option to select an answer. FIX and ensure this is a RULE". In an assessment the first tap on a choice is the answer: it is saved at once and the next question comes, with no Next button, no changing it, and never a right or wrong signal (Build Queue 800). Every change to `src/routes/student/PlacementTask.tsx` keeps this.

## No blood, anywhere
Direct teacher rule (2026-10-13): "NO BLOOD!! IN any supernature or otherwise." No blood, wounds or gore in any art, animation, text or sound across the whole platform. Predators "catch" and prey poofs away; nothing is ever shown hurt.
