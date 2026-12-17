# Homeplot V2 Plan: arcade first, one bank, an adaptive engine ready for ELA

**Status: PLAN ONLY (Build Queue 976 and 977, 2026-12-17).** Nothing in this plan has been built. Her rule for this turn (verbatim): "nothing should be done right now but building the dev plan for v2". Each phase below starts only after she answers the 10 questions (section 7) and says go. Each phase then ships to the preview link first, and goes to main only with her approval.

**Her brief (verbatim, 2026-12-17):** "the current kids dashboard will be considered V1. we need to improve v1 and will review/audit, evaluate, and propose improved solutions for V2 that will improve the way the accadmemics integrate with the arcade games, removing the live world view (Yogalandia/town square and the student homes) in its entirety to free up more room for the arcade games. The new v2 will prioritize the way the adaptive engine runs and will make room for a way to adopt that into an ELA engine). The main dashboard bank will now integrate with all games so they are using their main money to buy in-game power ups, upgrades, and other in-game features. This will be evaluated and updated/applied to all arcade games. Delete/retire the following games without perminetly deleting their assets - keep them in our library to use futeristacally, just delete the game to get more space: space bowling, bakery match, pet show ring, rescue shelter, doc fishing, farm grow, lighthouse signal, gem mine, memory match, plinko, crossy road, and christmas cat chase. I want you to review all these features (primarily im looking to start with the student facing side and the main academic engines, and how the new bank features will integreate with accadmics and game plauy) and then we will add a note that v1 aduiting will happen futuristically for the other teacher facing sides and other things. i need to brainstorm the bank features/game play/money things. give me a proposal and 10 questions for me to consider so we can get the best developed plan."

**Scope of this audit:** the student side, the academic engines, and how the bank connects academics to game play. **The teacher side is not audited yet.** That includes Build Mode, Academics pages, question sets, reports, the Economy page and Marketplace Manager. It is a future V1 audit, logged in section 8.

---

## 1. V1 audit: what exists today (student side)

### 1.1 Arcade

- The Arcade has 26 games: 25 game cards in `src/lib/nativeGames.ts`, plus Quiz Mode.
- **Adding or removing a game takes edits in about 10 places:**
  - the card (`nativeGames.ts`)
  - the id and label (`types.ts` `NativeGameId`, `NATIVE_GAME_LABELS`)
  - the route (`App.tsx`)
  - the Arcade shelves (`GamesHub.tsx`)
  - breadcrumbs (`navTrail.ts`)
  - the dev harness (`GameHarness.tsx`)
  - the world building roles (`townLayout.ts`, `MapPins.tsx`, `WorldEditor.tsx`, `IslandBuild.tsx`)
- **There is no "retire" switch.** Old games were retired by deleting their files and pointing their building role at the Arcade.
- **Games ask questions in three different ways:**
  - **A:** the game calls QuestionScreen itself. Chess, Bubble Shooter, Shape Dash, Alchemy, Castle Defense and Quiz Mode work this way.
  - **B:** the `useAsk` helper: answer, then act. Word Search, Bakery Tycoon, Restaurant, Merge 'Em, Rocket Chickens, Creaturemon and Sky Slap use it.
  - **C:** the lower `useGameQuestions` helper.
- **Yoga's Revenge is the odd one out.** It draws questions directly, so it ignores assignments and pays nothing per answer.

### 1.2 Academics inside games

- Every answer goes through `QuestionScreen`, which:
  - updates mastery and the adaptive engine (`recordAnswer`)
  - counts toward "any game" assignments
  - logs the question
  - feeds the streak
- **Where a game's questions come from, in order:**
  1. an open game assignment
  2. starred (focus) sets, used 100% of the time while any set is starred
  3. the adaptive math engine
  4. generated arithmetic or morpheme questions
- **With nothing starred, games ask math only.** ELA reaches the Arcade only when she stars an ELA set.
- The Learn/Play switch works well and stays in V2. Learn is required Monday to Friday, 7am to 3pm, and an assignment locks Learn on.

### 1.3 The adaptive engine (math only)

- **Math placement** (`mathPlacement.ts`, `placementAnalysis.ts`):
  - a staircase test of about 30 questions
  - error types
  - the grade 5 report card and a learning plan
- **Everyday practice** (`adaptivePractice.ts`, about 580 lines):
  - a working level plus a score for each skill, seeded from assessments
  - skills in order: a skill opens when the one before it is ready
  - questions aimed at about 80% right, with review every 5th question and step-backs after misses
  - mastery at 19 of the last 20 right on 3 or more days
  - adaptive assignment runs that play inside any game
- **The engine and the math content are tied together in one file.** Topics, the item banks and the order of skills are all math-specific. Nothing can plug in a second subject today.
- **ELA has no matching engine:**
  - no ELA placement
  - no item bank with difficulty or standards
  - no skill map or mastery
  - The only ELA adaptivity is the symbol sentence help ladder (`sentenceWriter.ts`, 4 levels).
- **Dead code:** `GrammarSandbox.tsx` and about 10 ELA content files that only it uses are not routed anywhere. They were replaced by the Literacy Manipulatives embed.
- **Rule check:** `formulaBank.ts` holds a local copy of her formulas. Under the shared-engine rule, formula codes belong in the Symbolic Grammar Engine. V2 should read them from the engine.

### 1.4 The bank and game money

**The bank**

- One balance (`students.coins`, in cents) with a full register.
- Every change goes through `recordTransaction`.
- Weekend earnings are doubled.

**Earning**

- $1 per finished task
- streak interest: 1% of the balance per streak day, capped at 20%
- $1 per right answer in games (Alchemy $0.50)
- streak chests
- the Daily Spin
- badges
- world income: Gas Pump, Neighbor talk, the quest prize

Assessments and Play mode pay nothing. That is correct and stays.

**Spending**

- Marketplace: style, emotes, fonts, colors, voices, prizes, pets, pet food, home furniture and yard items
- Streak Freeze, Skip Pass, Supernature ingredients

**Game money today: three separate systems that do not talk to each other**

1. **Marketplace power-ups:** only 4 exist. Two are for Shape Dash (Extra Heart, Starting Shield). Two are for Space Bowling (Strike Shuttle, UFO), which is on the retire list.
2. **Arcade Coins** (`arcadeCoins.ts`, Build Queue 973):
   - A wallet bought with bank money, 10 coins per $1 by default.
   - It is one way: no money comes back to the bank.
   - Only Sky Slap uses it, for gloves.
3. **Each game's own currency, not tied to the bank:**
   - Rocket Chickens coins
   - Bakery Tycoon bakery money
   - Restaurant cash
   - Yoga's Revenge points and its store
   - Castle Defense gems
   - Sky Slap slaps

**Gaps**

- There is no teacher switch to pause spending or earning.
- There is no daily earning cap beyond the chest and interest caps.

### 1.5 The live world (to be removed)

- **Size:** Town Square about 5,900 lines, Home Room about 2,000, Creative Island about 1,050, and the teacher World Editor about 5,000. That is roughly 14,000 lines plus the 3D world assets.
- **The world is not the landing page any more.** Students land on the Computer (`/student/home`), so removing it does not change the first screen.

**What leans on the world and needs a new home**

1. **The Gas Pump question game.** It has a game id, and assignments can point to it.
2. **The path to assignments.** The arrival card, the to-do list and the Bawk next-task nudge live in Town. The AssignmentAlert stays.
3. **Pets.** Home Room is where pets live. Pets follow the student and are cared for in Town, and their needs drop only while the student is in Town. Pet Finder, Pet Journal, Buff Doge Gym and DeskPets stand on their own.
4. **The Neighbors cast.** Their data lives in the world folder but is also used by the SEL check-in, the check-in reminder, game wrap-ups and the Mailbox. It must move out of the world folder before deleting.
5. **Marketplace items with no use once the world is gone:** home furniture, yard items and emotes. Emotes also show on avatars elsewhere.
6. **Smaller pieces:**
   - the Joke Book
   - the Passport and Mailbox back buttons, which point to Town
   - home visits and knocks
   - Creative Island
   - the main menu's Town Square entry and the Computer's Town widget
7. **Shared code to untangle before deleting:**
   - `store.ts` and `sync.ts` import the ground size from `townLayout.ts`.
   - Games read `world_reduce_motion` for calm mode.

---

## 2. What V2 is: five pillars

1. **Arcade first.** The space the world took goes to the Arcade. The Computer stays the home screen and the Arcade becomes its center.
2. **One adaptive engine for any subject.** The math engine is rebuilt as a subject-neutral core with a Math pack, and an ELA pack can plug in.
3. **One bank, every game.** Academics earn and the arcade spends. Every game has the same in-game shop that charges the main bank.
4. **A smaller arcade.** The 12 games move to the library, kept but not playable.
5. **No live world.** Town Square, Yogalandia, homes and Creative Island move to the library. Everything they did that students still need gets a home elsewhere.

---

## 3. Proposal: the adaptive engine (the V2 priority)

### 3.1 A subject-neutral core

- Split `adaptivePractice.ts` into two parts:
  - **The core:** the learner model, the item picker, mastery, step-backs, review and adaptive runs.
  - **Subject packs:** each pack supplies a skill map (skills and which skill comes before which), an item bank (each item has a skill, a difficulty and a standard) and a placement test.
- **Math moves first, with no change students can see.** Same questions, same levels, same mastery rule, checked against the current engine with tests before switching over.
- **Saved progress carries over.** The `adapt:<id>` rows are kept, or converted on first load.

### 3.2 The ELA pack
**The curriculum and the adaptive logic stay separate**, following her shared-engine rule:

- The Symbolic Grammar Engine supplies the curriculum: symbols, formula codes and the word-job rules.
- The dashboard's ELA pack supplies the adaptive side: the skill map, the item bank built from her curriculum, placement and mastery.

**V1 of the pack covers one strand first, which she picks (Question 7).** The steps:

1. A skill map for that strand, ordered from her curriculum.
2. An item bank of 3 difficulty steps per skill, built from the engine (for example, symbol sentences at help level 1 to 4).
3. A short ELA placement, one answer per question, following the assessment rule.
4. The same mastery rule as math, or one she sets.

**Mixing subjects in games:**

- A teacher setting per student, for example 50% math and 50% ELA.
- An open assignment still comes first.
- Starred sets keep their 100% override.

### 3.3 One way for every game to ask

- Every remaining game uses one question helper (`useAsk` and `useGameQuestions`).
- That gives every game the same assignment order, pay, streak and Learn/Play behavior.
- Yoga's Revenge is fixed to honor assignments and pay.
- **Three standard "question moments"** a game can use:
  - **Gate:** answer to act (a hop, a swing, loading the cannon).
  - **Round break:** a few questions between rounds.
  - **Charge:** answer to charge a power-up meter (Merge 'Em already does this).

---

## 4. Proposal: one bank, every game (for her to brainstorm on)

### 4.1 The model: "Academics is the job, the arcade is the store"
**Students earn bank money from academics:**

- tasks, assignments, right answers in Learn mode, the streak, badges and the Daily Spin
- Assessments never pay.

**Students spend bank money inside games** in one standard **Game Shop** panel, the same layout in every game, opened from the game's start card. It has three shelves:

| Shelf | What it is | Lasts | Examples |
|---|---|---|---|
| Power-ups | Help for one round | One round, then used up | extra heart, starting shield, slow time, bomb bubble |
| Upgrades | Make you better in that game | Forever (per game) | a stronger glove, a faster cannon, a second oven |
| Looks | Change how it looks | Forever | skins, trails, boards, piece sets |

- **Prices are in bank dollars, the same money everywhere.** A $5 power-up costs the same as $5 in the Marketplace, which keeps the Piggy Bank lesson honest.
- **Each purchase is a register row** (`purchase-game`, with the game named), so it shows in the Piggy Bank and the needs-and-wants tags work.
- **Savings goals can name a game item**, for example "Save $40 for the Rocket glove."
- **The current Marketplace power-ups move into each game's own shop.** The Marketplace keeps the non-game items.

### 4.2 What happens to the existing game currencies

- **Arcade Coins:**
  - My recommendation is to retire the extra coin step and charge the bank directly.
  - Coins students already hold are converted back to dollars at the rate they paid.
  - Her call: Question 1.
- **Games whose money is part of the game** (Bakery Tycoon, Restaurant, Castle Defense gems during a match):
  - They keep that money inside the game, because running the business is the game.
  - The bank buys things from outside: permanent upgrades, starting boosts and looks.
- **Games whose currency is only a shop currency** (Rocket Chickens coins, Yoga's Revenge points, Sky Slap slaps):
  - Their shops move to the bank.
  - The in-game currency becomes score, or a small free way to unlock (her call: Question 3).

### 4.3 Game by game (the 14 games that stay)

| Game | Today | Proposed shop (bank money) |
|---|---|---|
| Sky Slap | Gloves for Arcade Coins or slaps | Gloves (upgrades), round power-ups (shield, speed), glove looks |
| Rocket Chickens | Own coins buy upgrades | Cannons, jetpacks, gliders as upgrades; launch boosts; chicken looks |
| Bakery Tycoon | Bakery money (the game) | Permanent ovens and helpers, a starting boost, shop looks |
| Restaurant | Cash (the game) | Starting workers, events, decor looks |
| Castle Defense | Gems in a match | Starting gems, tower unlocks, tower looks |
| Yoga's Revenge | Points store | Its power-ups, extra life, Yoga outfits |
| Merge 'Em | Power-ups from the Power Meter | Starting power-ups (the meter stays free), board looks |
| Bubble Shooter | Power-ups found in play | Starting power-ups, ball and shooter looks |
| Shape Dash | Marketplace heart and shield | Same two in its own shop, plus cube and trail looks |
| Creaturemon | No shop | Catch orbs, training snacks, creature looks |
| Slime Chess | No shop | Looks only (slime piece sets, boards) |
| Alchemy | No shop | A reveal hint, book page looks |
| Word Search | No shop | A word reveal, grid themes |
| Quiz Mode | No shop | None (academics only) |

### 4.4 Guardrails (so money never beats learning)

- **Learn mode first.** Shops open in Learn and Play. Earning happens only in Learn.
- **Prices are tuned so one day of academics buys one or two real things.** The sizing rule is a teacher setting.
- **A daily earning cap and a pause switch for the whole economy** (teacher side, later).
- **Leaderboards:** her call (Question 3) on whether bought upgrades count, or whether boards run on even settings.
- **Never buy answers.** No shop item skips, reveals or changes an academic question. The Skip Pass stays a Marketplace item under her rules.

---

## 5. Proposal: retiring the 12 games (kept in the library)
The 12 games to retire: Space Bowling, Bakery Match, Pet Show Ring, Rescue Shelter, Doc Fishing, Farm Grow, Lighthouse Signal, Gem Mine, Memory Match, Plinko, Crossy Road Hopper, Christmas Cat Chase.

**How, for each game:**

1. **Remove it from the app:** its card, route, shelf, breadcrumb, harness entry and building role.
2. **Old links and old assignments** that name the game open the Arcade instead, with no error.
3. **Move its code to `library/retired-games/<game>/`.** That folder is not built or shipped, but it stays in the repository.
4. **Move its art and sounds to `library/retired-assets/<game>/`.** These are not shipped either, so the site gets lighter; Space Bowling alone is 39 MB.
5. **Git history keeps everything as well.**
6. **Each game gets a one-line entry** in a new `library/RETIRED.md`: what it was and how to bring it back.

**Shared pieces that stay in the app:**

- `public/games/fishing` and `public/games/farm` (pet food pictures)
- `/sounds/bakery` (Castle Defense)
- `PlinkoBonus.tsx` (Bubble Shooter's power-up list)

**Goes with them:** the teacher Plinko Theme Builder and Game Themes page, the Space Bowling best-score badge, and the Bakery and Space Bowling building roles.

**Money:**

- Students who own unused Space Bowling power-ups get them refunded to the bank.
- `bakery-match` register rows stay readable in the Piggy Bank.

---

## 6. Proposal: removing the live world (kept in the library)

**Removed:**

- Town Square / Yogalandia
- Home Room and home lots
- Creative Island
- home visits and knocks
- the Joke Book
- the Town main menu entry and Computer widget
- the teacher World Editor, which only exists for the world

The code moves to `library/world/` and the 3D world assets to `library/retired-assets/world/`.

**Supabase data is kept, not deleted:**

- `world_objects`, `home_rooms`, `ground_patches`, `wall_segments`, the world columns on `students`, and the town style rows
- The app stops reading them.
- Nothing is dropped, so the world could return.

**New homes, my suggestions (her calls in Questions 8 and 9):**

1. **Assignments:** a "Today" card at the top of the Computer, replacing the arrival card, to-do list and Bawk nudge. The AssignmentAlert stays.
2. **The Gas Pump game:** retire it with the world, or move it into the Arcade as a small game. Assignments that name it open the Arcade.
3. **Pets:**
   - Pets live in the Pet Journal and as DeskPets on the Computer.
   - Pet needs stop dropping, since the Town clock is gone.
   - "Take home" opens the Pet Journal.
4. **The Neighbors cast:** their data moves to `src/lib/` so the SEL check-in, game wrap-ups and Mailbox keep working.
5. **Home furniture, yard items and emotes:** refund, keep as a collection, or turn into arcade looks (Question 9). Furniture and yard items stop being sold.
6. **Passport and Mailbox** stay as Computer apps, with their back buttons pointing to the Computer.
7. **Shared code:**
   - The ground size moves out of `townLayout.ts` into `store.ts`.
   - Calm mode keeps reading the same saved setting, under a clearer name later.

---

## 7. Her 10 questions (asked in chat 2026-12-17; her answers decide)

**Bank and money**

1. **One currency or two?**
   - Do students spend bank dollars directly in every game?
   - Or does every game use the Sky Slap model, where bank dollars buy each game's own coins?
   - (Suggested: one currency, so prices mean the same thing everywhere.)
2. **What can money buy in a game?** Any of: power-ups for one round, upgrades that last, looks only, extra lives or continues, unlocking levels or modes.
3. **Can money buy wins?**
   - Can bought items make a student stronger than classmates on the leaderboards?
   - Or do leaderboards stay fair, with bought items being comfort or looks only?
4. **Earning from games:**
   - Today a right answer inside a game earns $1. Should games still pay into the bank?
   - Or should only academics fill the bank, with games only spending ("academics is the job, arcade is the store")?

**Academics inside the games**

5. **Who decides when questions appear?** The adaptive engine (it picks the moment and how many), her (a fixed number per round), or the student (answering to "buy" a power-up)?
6. **A question for a power-up:** Should some power-ups cost correct answers instead of money? For example, 3 grammar questions in a row turns on a shield.
7. **ELA engine priority:** Which strand comes first: Symbolic Grammar, phonics and sounds, morphology, spelling rules, or sentence writing?

**Removing the world**

8. **The new landing page:** the Computer desktop, the Arcade, or a new "Today" screen (assignments first, then the arcade)?
9. **Things students bought for the world** (pets' home, furniture, yard items, emotes): refund, turn them into arcade items, or keep them as a collection to view?

**Scope**

10. **The pilot game:** Which arcade game is rebuilt first on the V2 bank and adaptive model? (Suggested: Sky Slap, since its coin engine already exists. Then roll out to the rest.)

---

## 8. Phases (each on the preview link first; main only with her approval)
| Phase | What | Waits on |
|---|---|---|
| 0 | Her answers to the 10 questions; this plan updated | Her |
| 1 | Retire the 12 games to the library | Her go (no open questions) |
| 2 | Remove the live world to the library; new homes for its pieces | Questions 8, 9 |
| 3 | One question helper for every game; Yoga's Revenge fixed | Question 5 |
| 4 | The Game Shop standard, on the pilot game | Questions 1 to 4, 6, 10 |
| 5 | Game Shop rolled out to the other 13 games, one at a time | Phase 4 approved |
| 6 | Adaptive core split out; math moves onto it with no visible change | Her go |
| 7 | ELA pack v1 (first strand, placement, mixing setting) | Question 7 |
| 8 | Teacher economy controls (game price table, earning cap, pause switch) | Part of the teacher audit |

**Future, not started: the V1 teacher-side audit.** It covers Build Mode, Academics, question sets, reports, the Economy page, Marketplace Manager, assessments and the teacher live view. Per her brief, it happens after the student side.

## 9. Watch-outs

- **Old data names retired things.** Tasks, register rows and saved buildings may name a retired game or a world place. Every one must fall back to the Arcade or the Computer, never to an error screen.
- **Math adaptivity must not change while the engine is split.** Tests compare the old and new pickers before the switch.
- **Removing world income** (Gas Pump, Neighbor talk, quest prize) slightly lowers what students earn. Prices in Phase 4 account for it.
- **The world removal is large** (about 14,000 lines). It ships in its own push so it can be checked on the iPad before anything else rides with it.
