# Homeplot V2 Plan (version 2): her answers, Fur Tokens, the math pathway, question integrity

**Status: PLAN ONLY (Build Queue 976, 977, 978; updated 2026-12-17 with her answers).**

- Nothing here is built yet.
- Each phase (section 11) starts only after she says go. It ships to the preview link first, and goes to main only with her approval.
- Her standing rule while planning (verbatim): "nothing should be done right now but building the dev plan for v2".

**What V2 is.** The current dashboard is V1. V2 makes the following changes:

- Removes the live world, 12 games, Grammar Gus, the Library and Buff Doge Gym.
- Runs the whole dashboard on one currency, **Fur Tokens**, earned only by answering questions.
- Rebuilds the math adaptive engine around each student's **individual learning pathway** to 6th grade equivalency by June 2027.
- Sets one fixed question standard for every arcade game. Students cannot change it.
- Closes every way to avoid, skip or game a question.

**Not in V2 for now (her words):**

- ELA: "dont do anything for ela yet. i will do that later, just build the math engine now."
- The V1 audit of the teacher-facing side. This includes Build Mode, Academics, question sets, reports, Economy and Marketplace Manager. It happens later.

---

## 1. Her decisions (2026-12-17, verbatim, then what each means)

**1. Currency.**

- Her words: "The whole game will run on a currency called Fur Tokens. 100 fur coins equal 1 fur dollar, just like 100 cents equals one dollar in USD. This currency will be earned from answering questions. (1 question = $0.01) Assignmetns themselves will no longer have a set currency earned at the end. Completing an assignment equates to one wheel spin. We need to edit what will be on the wheel to spin and make larger currencies harder to earn. We need to be more specific about earning/keeping a streak and the interest earned. The sky slap model should be used as a base as it is a collection of ideas i put in yesterday, but i have not finalized or tested anything."
- What it means:
  - 1 Fur Token is 1 cent. 100 Fur Tokens make 1 Fur Dollar (F$1.00).
  - Each question earns 1 Fur Token.
  - Tasks and assignments pay no money. A finished assignment earns one spin.
  - Section 3 sets out the new wheel, streak and interest.

**2. Spending.**

- Her words: "Fur tokens (money) will be used to buy just about anything, but especially things that cannot be earned in game otherwisse (special power ups, abilities, access, etc.) You need to remove everything from the marketplace itself other than the prizes (minecoins). the marketplace will become a place to buy dashboard native things like skip question passes (which will now always show on the main question screen if a student has them - a skip question pass should cost $25 and students can purchase as many as they want), streak freeze (must purchase proactive or retroactively, streaks no longer freeze on any days but Saturday/Sunday). All arcade games will have a marketplace specific to them (but all games' marketplace pages can be seen in tabs on the main marketplace), and when things are purchased it goes to the game. Things that can be purchaed, for example, are extra special gloves for slap battle, a completely new restaraunt for the restaraunt game"
- Section 4 covers this.

**3. Leaderboards.**

- Her words: "No leaderboards other than personal. no wins can be bought"

**4. Do games still pay?**

- Her answer: "See previous answer". Games pay 1 Fur Token per question through the same question rule. There is no separate game pay.

**5. Who decides when questions appear?**

- Her words: "all games need to be evaluated for how they present questions to students, at what frequency, if they can pause/turn off questions (all games should have a learn and play mode. learn mode should be default on from 7AM-3PM Monday-Friday (with no play mode option unless explicitly turned on by me), turning to play mode automatically when not at the learn mode times of day. The adaptive engine should run based on the students previously scored questions (it should constant learn and grow, and update the individaul student learning pathway. Individual student learning pathways should be bible, and the ever changing evolving structure that supports the two students to getting to end of year, 6th grade equavelency by June 2027. All games need to be evaluated on what they currently do so we can set a standard precident for how many and at what frequency they are popping up to stuents (some games have natural round ends where questions can be show, others will have to interupt at certian time intervals). I want a standard that is set for each game so the number of questions and frequency (and tuype of questions like the adaptive engine) are not options for the students."
- Sections 5, 6 and 7 cover this.

**6. Questions as the price of a power-up?**

- Her answer: "no never". Power-ups are only bought with Fur Tokens, or found in normal play. Answering a question never unlocks a power-up.
- This changes Merge 'Em (answer to pick a power-up), Bubble Shooter (a right answer gives a power-up) and Creaturemon (answer to charge a special move).

**7. ELA.**

- Her words: "dont do anything for ela yet. i will do that later, just build the math engine now."

**8. Landing page.**

- Her words: "computer desktop as it is now shoul dbe the first landing page."

**9. Things bought for the world.**

- Her words: "pets should stay as dashboard add ons like they are now. no refunding for anything, nothing but the pets should stay. everything else should just delete."

**10. Pilot game and removals.**

- Her words: "sky slap is good, but first lets really finalize what the engine will be \-\-\- take all my answers, present the new v2 pdf. Also, Remove grammar gus (engine and app entirely), library, and buff doge gym. Make sure pet finder is updated so students no their pets will just live on their dashboard now. \-\-\- in V2 a serious priority is that we need to Prevention from leaving questions, skipping questions, answering too quickly, answering numerous times incorrectly, and any way that they can hack/break/crack/bug the system to avoid answering question (audit and evaluate this)"

**This replaces earlier rules:**

- $1 per right answer (shipped 2026-10-04)
- task and assignment money rewards
- the V1 Learn/Play unlocks (Build Queue 661)
- the Marketplace tabs
- the Arcade Coins step (Build Queue 973)

---

## 2. What is removed in V2

| Removed | How | Kept |
|---|---|---|
| **12 games:** Space Bowling, Bakery Match, Pet Show Ring, Rescue Shelter, Doc Fishing, Farm Grow, Lighthouse Signal, Gem Mine, Memory Match, Plinko, Crossy Road Hopper, Christmas Cat Chase | Card, route, Arcade shelf, breadcrumb and building role removed. Old links and old assignments open the Arcade. The teacher Plinko Theme Builder and Game Themes page go too. | Their code goes to `library/retired-games/` and their art and sounds to `library/retired-assets/` (not shipped, kept in the repository), with a list in `library/RETIRED.md`. These shared pieces stay in the app: `public/games/fishing` and `public/games/farm` (pet food pictures), `/sounds/bakery` (Castle Defense) and `PlinkoBonus.tsx` (Bubble Shooter). |
| **The live world:** Town Square / Yogalandia, Home Room and home lots, Creative Island, home visits and knocks, the Gas Pump, the Joke Book, the Town menu entry and Computer widget, the teacher World Editor | Deleted (her answer 9). Everything bought for the world (furniture, yard items, emotes) is deleted with no refund. | Pets. The Neighbors' character data moves to `src/lib/` because the SEL check-in, game wrap-ups and the Mailbox use it. The world's 3D assets go to `library/retired-assets/world/`. The world's database rows are exported to a backup file in the library, then deleted. |
| **Grammar Gus,** the engine and the app: the Workboard, Classic, boards, Read and Respond, the teacher Writing and Reading pages, the Gus report and settings, live boards, the Gus Computer app | Deleted (her answer 10). | Its word lists (`wordbank`, `extraNouns`, `irregularVerbs`) move to `src/lib/wordData/` first. Symbol sentence questions on the question screen, the teacher's symbol set editors and the Dictionary/Thesaurus all read them. |
| **The Library** (`/student/library`, Gus's Read and Respond reading shelf, and its teacher shelf) | Deleted. | Nothing. (This reads "library" as the Library app, not the folder where retired games are kept.) |
| **Buff Doge Gym** (the gym, sign-in, drop-off fee and gym watcher) | Deleted. | The pets' trick data in `petGym.ts`, because pet talk and pet speak use it. Pets keep the tricks they know. |
| **Marketplace tabs:** style, emotes, writing (fonts and colors), voices, power-ups as they are now, pets, pet food | Removed from the Marketplace (her answer 2). | Prizes (Minecoins) stay. See section 4 for the new tabs. |
| **Game money systems:** Arcade Coins, the 4 Marketplace power-ups, Yoga's Revenge points shop | Replaced by game shops in Fur Tokens. | In-game earnings that are the game itself stay inside the game (section 4.4). |
| **Classmate rankings and bought wins** | There are no class leaderboards today. Personal boards stay. | Personal bests and personal boards. |

**Pets in V2 (her answer 9: pets stay as dashboard add-ons):**

- **Pet Finder:**
  - "Take [pet] home" becomes "[Pet] will live on your dashboard". It opens the Computer with the pet hopping on it.
  - Every mention of the shelter in Town, Home Room or "home is full" is reworded to "your dashboard".
- **New pets show on the Computer automatically.** Today a student must turn each pet on in edit mode.
- **Pet Journal:** its Town Square button is removed.
- **Pet needs:** they only dropped in Town Square, so they stop dropping until a dashboard care plan is made.

---

## 3. Fur Tokens: earning, the wheel, the streak, interest

### 3.1 The currency

- **1 Fur Token = 1 cent. 100 Fur Tokens = F$1.00.**
- Prices are shown as Fur Dollars ("F$25.00"). Small amounts can show as tokens ("12 Fur Tokens").
- It is still one balance with one register in the Piggy Bank, so every purchase and earning is a row the student can read.
- The weekend double ends: weekends are not school days.

### 3.2 Earning

- **1 Fur Token per question, in Learn mode only.** Whether a wrong answer also earns a token is Open Question 1. Skipped questions, left questions and Play mode earn nothing.
- **The token lands the moment the question is answered,** never on "Leave". Today 7 games lose pay if the student leaves any other way.
- **A finished assignment earns 1 spin, once.** Today a finished task can be paid again from Review mode or by unchecking and re-checking it. That is fixed (section 7).
- **No other money income.** Task rewards, the assignment completion reward, badge cash, streak chests, world income and the weekend double all end.
- **What a day looks like:**
  - A student who answers 100 questions earns F$1.00 a day.
  - A F$25 Skip Pass is about 2,500 questions, or about 25 school days. (Open Question 3.)

### 3.3 The wheel (one spin per finished assignment)

- **Wedges are drawn at their true size,** so the wheel never looks more generous than it is.
- **Big prizes are rare.**
- **Proposed wheel:**

| Wedge | Chance |
|---|---|
| 2 Fur Tokens | 25% |
| 5 Fur Tokens | 20% |
| 10 Fur Tokens | 15% |
| 25 Fur Tokens | 10% |
| 50 Fur Tokens | 5% |
| F$1.00 (100 tokens) | 2% |
| F$5.00 (500 tokens) | 0.5% |
| Spin again | 7.5% |
| A power-up for a game the student plays (goes into that game) | 10% |
| Streak Freeze | 4% |
| Skip Pass | 1% |

- On average a spin is worth about 13 Fur Tokens plus the item chances.
- The daily free spin ends. The only spins are finished assignments and streak milestones.
- She can change any wedge or chance later from the teacher side.

### 3.4 The streak (one streak, specific rules)

- **The two V1 streaks merge into one:** the question streak and the assignment streak.
- **What counts:**
  - A **school day** (Monday to Friday) counts when the student **finishes that day's assignment**.
  - On a school day with no assignment, it counts at **20 right answers in Learn mode**. (Open Question 10.)
- **Weekends:**
  - Saturday and Sunday are frozen for everyone, automatically.
  - They never break a streak and never add to it.
  - The Feelings-wheel weekend save ends.
- **A missed school day breaks the streak unless the student bought a Streak Freeze for it:**
  - **ahead of time** (pick the day), or
  - **afterwards**, within the window in Open Question 5.
- **Freezes are never used automatically.** No free starting freeze.
- **Streak milestones** replace daily chests: 1 bonus spin at 5, 10, 20, 40 and 60 days. Chests end. (Open Question 10.)

### 3.5 Interest (teaches saving)

- **Paid once a week, Friday afternoon,** on the **lowest balance the student held that week**. Spending and refilling cannot game it.
- **The rate grows with the streak:**

| Streak | Weekly rate |
|---|---|
| 5 or more days | 1% |
| 10 or more days | 2% |
| 20 or more days | 3% |
| 40 or more days | 5% |

- **Capped at F$2.00 a week.** It shows in the Piggy Bank with a "how interest works" chart.

---

## 4. Marketplace V2 and the game shops

### 4.1 The main Marketplace

- **Dashboard tab:**
  - **Skip Question Pass,** F$25, buy as many as you want.
  - **Streak Freeze,** bought for a coming day or for a missed day (section 3.4). Price: Open Question 3.
- **Prizes tab:** Minecoins. The Fur Dollar to real-dollar rate needs her number: Open Question 3.
- **One tab per arcade game.** Each shows that game's shop. Anything bought there goes straight into the game.
- **Removed:** all other tabs (style, emotes, fonts and colors, voices, pets, pet food, power-ups as they are now). What happens to items students already own is Open Question 8.

### 4.2 The Skip Question Pass on the question screen

- When a student has a pass, a **"Skip (1 pass)" button always shows** on the question screen.
- **Not allowed** in assessments, placement, or the one-answer assessment mode.
- Using it:
  - uses up 1 pass
  - earns no token
  - is recorded as **skipped** (not right, not wrong)
  - brings the same skill back later
  - shows in her report
- **Replaced:** the V1 Skip Pass that crossed off a whole task.

### 4.3 Each game's shop (the Sky Slap model, finalized later)

- **It sells what cannot be earned in the game:** special power-ups, abilities and access.
- **Examples:**
  - Sky Slap: special gloves.
  - Restaurant: a completely new restaurant.
- **Bought items are kept by the game,** in the student's own saved data (not on the iPad), so nothing is lost on another iPad.
- **No bought item can win against a classmate.** There are no class boards. Whether bought items can be stronger against bots is Open Question 4. Classmate versus modes are Open Question 7.

### 4.4 Game currencies inside games
**Earned money that is the game itself stays in the game.** Spending it is how these games are played:

- Bakery Tycoon money
- Restaurant cash
- Castle Defense gems
- Rocket Chickens coins
- Sky Slap slaps

**Fur Tokens buy the special things on top:**

- new restaurants
- special gloves
- special cannons and chickens
- special towers
- special treats or ovens

**Removed:**

- Arcade Coins. A student's unused coins are converted back to Fur Tokens at the rate paid.
- Yoga's Revenge points shop. Its power-ups move to its Fur Token shop.

---

## 5. Learn and Play (one standard for every game)

- **Learn mode is on Monday to Friday, 7:00 AM to 3:00 PM.** In Learn, questions run at the game's fixed standard (section 6).
- **No Play option in those hours unless she turns Play on.** All V1 unlocks end:
  - "done for today"
  - paused assignments
  - the check-in break
  - Creaturemon's free pass
  - Alchemy's "Just explore"
  - Yoga's Revenge's own toggle
- **Outside those hours, Play mode turns on by itself.** In Play there are no questions and no tokens.
- **The clock is the server's, not the iPad's.** Changing the iPad's date or time changes nothing. A game left open re-checks every minute, so a game opened in Play before 7:00 AM switches to Learn at 7:00 AM.
- **Her switch:** she can turn Play on for one student, the class, or a time window, and turn it off again.
- **Every game joins the standard helper,** including Yoga's Revenge, Quiz Mode and Restaurant, so all of them behave the same way.

---

## 6. The question standard for each game (fixed, not a student option)

**Applies to every game:**

- **Students cannot change:**
  - the number of questions
  - how often they come
  - where questions come from
- **Gone:** the rounds and questions sliders, the question-set picker, and every "questions on/off" choice.
- **Questions come from the student's pathway (section 8),** unless she has starred a set or an assignment names one.
- **She can change a game's numbers later** from a teacher table. Students cannot.
- **Target:** about 1 to 2 questions per minute of play, shown at natural breaks where the game has them, and on a timer where it does not.

| Game | Natural breaks? | V1 today | V2 standard (proposed) |
|---|---|---|---|
| Slime Chess | Yes (turns) | Student picks 1 to 10 per turn | **1 question at the start of each of the student's turns** |
| Bubble Shooter | Yes (rounds of up to 3 min) | 5 to 15 per round, rounds 1 to 10 | **5 questions before each round; 3 rounds a game.** Right answers no longer give power-ups (answer 6). |
| Shape Dash | No (continuous run) | Every 15 to 120 s (student picks), 1 per crash | **1 question every 60 s of running, at a safe moment;** 1 question to respawn after a crash |
| Alchemy | No | 1 to 10 combos between breaks (student picks) | **1 question after every 3 combinations,** and at least 1 every 90 s. "Just explore" removed in Learn. |
| Word Search | Yes (6 words) | Only when the student taps "reveal" | **1 question for each word,** shown automatically before the next word appears (6 per board) |
| Bakery Tycoon | No (idle clicker) | Only on purchases; unlimited free clicking | **1 question every 60 s while open, and 1 per purchase.** Closing time after 15 questions. Bakers do not earn while the student is away. |
| Restaurant | Yes (days and levels) | Default: only for events, student-chosen triggers | **1 question every 90 s while open, 3 at closing time, 1 per upgrade, 5 to start an event.** All on, fixed. The cash register quiz stays. |
| Yoga's Revenge | Yes (waves) | 1 per wave; no assignments, no pay | **1 question before each wave, mini battle and boss, 1 to revive.** Joins assignments and tokens. |
| Merge 'Em | No | Every 10 to 60 s (student picks); answer for a power-up | **1 question every 60 s.** No answer-for-power-up (answer 6). Rescue question when the board is full. |
| Rocket Chickens | Yes (each launch) | 1 to 5 per launch | **1 question before every launch** |
| Creaturemon | Partly (battles) | Free in school hours; answer to train, make orbs, charge moves | **1 question every 90 s while exploring, 1 before training, 1 per orb batch.** Special moves no longer cost a question (answer 6). Leaving a question gives nothing. |
| Sky Slap | No (continuous) | Every 30 to 120 s (student picks); none in live matches | **1 question every 60 s, and 1 before each new round.** Live matches: Open Question 7. |
| Castle Defense | Yes (waves) | 1 to 10 per wave, 3 to 10 waves | **3 questions before each wave; 5 waves.** |
| Quiz Mode | Yes | 5 to 30 per quiz | **10 questions per quiz** |

---

## 7. Question integrity (her "serious priority")

The audit found **30 ways** to avoid, skip or game questions in V1. These are the main ones.

| # | V1 loophole | Severity |
|---|---|---|
| 1 | Leaving a question in Sky Slap and Merge 'Em resumes the game as if it was answered. Creaturemon still lets a weak move happen. | High |
| 2 | Leaving or reloading drops a hard question with nothing recorded. A reload draws a new, possibly easier question. | High |
| 3 | Quiz assignments: a wrong answer can be erased by exiting before "Next". The question comes back with one wrong choice already ruled out. | High |
| 4 | Adaptive assignments finish on any answers. Tapping randomly finishes 20 questions in about 90 seconds. | High |
| 5 | A quiz pays the full reward whatever the score. Finished tasks pay again from Review mode or by unchecking and re-checking. | High |
| 6 | Play mode unlocks in school hours: "done for today" (10 right answers with no assignment loaded), Creaturemon, Alchemy "Just explore", Sky Slap live matches, Restaurant's events-only default | High |
| 7 | Students set their own question frequency and pick their own (easy) question set | Medium |
| 8 | Nothing after the 3-second read lock. Quiz assignments and symbol sentences have no lock at all. Fast right guesses are never noticed. | Medium |
| 9 | Unlimited wrong answers. Each miss gets a fresh question in 1.4 s, the right answer is never shown, and deliberate misses make questions easier. | Medium |
| 10 | Everything trusts the iPad's clock. The check-in break is stored on the iPad, so another student on it gets Play mode. | Medium |
| 11 | Merge 'Em counts each right answer twice toward the streak | Medium |
| 12 | Money, streak and progress are written from the iPad. The database accepts any change from anyone with the app's public key. | Medium (critical in principle) |

**V2 rules that close them:**

1. **A question cannot be left to get out of it.**
   - In Learn mode there is no ✕ on a question.
   - Leaving the game through the menu, or reloading, or switching apps, saves the open question to the student. It comes back first, wherever they go next.
   - The game action never happens without a right answer.
2. **One answer, then the right answer is shown.**
   - Every question allows one try.
   - After a miss, the correct answer shows and is read aloud for 3 seconds, then a new question on the same skill comes.
   - Quiz assignments save the answer the moment it is tapped.
3. **Misses in a row:**
   - After 3 misses in a row, the engine steps back with a worked example.
   - After 5, the game pauses for a 30-second "let's slow down" break that cannot be closed, and she gets an Inbox note.
   - The engine tells real misses from guessing by answer speed, so guessing does not make questions easier.
4. **Too fast:**
   - A read lock on every question type, including quiz assignments and symbol sentences. It is longer for longer questions, and lasts until the read-aloud finishes.
   - Answers faster than the reading time count as weak evidence in the pathway.
   - 3 too-fast answers in a row pause the game for 30 seconds.
5. **Skipping:** only with a bought Skip Question Pass (section 4.2), never in assessments.
6. **Assignments count right answers,** not just answers. A task pays its spin once, ever. Review mode and re-checking pay nothing.
7. **No student settings** for questions (section 6), and no question-set picker.
8. **Learn/Play by the server's clock,** checked every minute. Breaks are stored per student, not per iPad.
9. **Saved on the student, not the iPad:** game saves, pending questions, shop purchases and settings.
10. **Checked by the server:**
    - Tokens, spins, purchases, streak and interest go through checked server functions, not open writes from the iPad.
    - The database's open write rules are tightened.
11. **Her report:** a per-student integrity panel showing leaves, skips, too-fast answers, miss streaks and pauses.

---

## 8. The math engine V2: each student's learning pathway
**Goal (her words):** "Individual student learning pathways should be bible ... getting to end of year, 6th grade equavelency by June 2027."

**The pathway:**

- An ordered list of every math skill from the student's placement level to the end of 6th grade (Common Core grade 6).
- Each skill has a target week.
- The target weeks are worked out from:
  - the school days left (about 100 from now to June 2027)
  - the student's own measured pace (skills mastered per week)

**It updates after every answer and re-plans every night:**

- Mastered skills come off.
- Slow skills get more time and more practice.
- Skills the student has forgotten come back.
- A missed foundation skill (one a later skill depends on) is moved earlier.

**Mastery:**

- Kept from V1: 19 of the last 20 right on 3 or more days.
- New: it now also counts first tries only, answer speed (too-fast answers count less) and skipped questions (they count as not seen).

**Every Learn-mode question in every game comes from the pathway.** The engine picks:

- the skill
- the difficulty (aimed at about 80% right)
- review of earlier skills (about every 5th question)

**Checkpoints:** a short re-placement check each month (one answer per question, assessment rules). It confirms the pathway and moves it if the student has jumped ahead or fallen back.

**Pace meter, for her:**

- On track, ahead or behind.
- The projected date each student reaches 6th grade equivalency.
- Which skills are holding them back.
- Students see a simple progress path, not the dates.

**Engine work:**

- Rebuild `adaptivePractice.ts` around the pathway.
- Check that the question bank covers every 6th grade standard at 3 difficulty steps, and fill the gaps with generated questions.
- Saved progress carries over.
- ELA is not built now (her answer 7). The pathway is built so an ELA strand could be added later.

---

## 9. How academics and the bank fit together (the V2 loop)

1. In Learn hours, every game asks questions from the student's own pathway, at the game's fixed rate.
2. Each answered question earns 1 Fur Token, straight into the Piggy Bank.
3. Finishing an assignment earns 1 spin. The streak and the weekly interest reward coming back every school day and saving.
4. Fur Tokens buy special things in each game's shop, plus Skip Question Passes and Streak Freezes.
5. After 3:00 PM and on weekends, Play mode lets students enjoy what they bought, with no questions and no earning.

---

## 10. Open questions (she decides; suggestions in brackets)

1. **Does a wrong answer earn a Fur Token, or only a right one?** [Right answers only. Otherwise random tapping earns money.]
2. **Current balances:** students have money from the $1-a-question days. Reset to F$0, divide by 100 to match the new rate, or keep as is? [Divide by 100.]
3. **Prices:**
   - A F$25 Skip Pass is about 2,500 questions (about 25 school days at 100 a day). Is that right?
   - What does a Streak Freeze cost? [F$5]
   - What are Minecoins worth in Fur Dollars? [F$1 = US$0.10, as now]
4. **Bought power:** can a bought item be stronger inside a game against bots (for example a special glove), as long as no classmate is ever beaten by it? [Yes, against bots only.]
5. **Buying a freeze after a missed day:** how long is the window? [Until the end of the next school day.]
6. **Play mode in school hours:** all V1 unlocks end and only her switch turns Play on. Confirm. [Yes.]
7. **Classmate versus modes** (Sky Slap live matches, Creaturemon "Battle a friend"): keep them with questions every 60 s, keep them as Play-mode only, or remove them? [Play mode only.]
8. **Items students already own** from the removed Marketplace tabs (their character style, fonts, colors, voices; emotes are deleted with the world): keep using them, or delete? [Keep what they own; just stop selling.]
9. **Pets:**
   - Adopting cost $300 in V1, and pet food was sold in the Marketplace. Where are pets and food bought now? [In Pet Finder itself.]
   - Do pets need care on the dashboard? [Not for now.]
10. **The streak day:**
    - Is "finished the day's assignment, or 20 right answers on a day with no assignment" right?
    - Are bonus spins at 5, 10, 20, 40 and 60 days right?

---

## 11. Phases (each on the preview link first; main only with her approval)
| Phase | What | Waits on |
|---|---|---|
| 1 | **Removals:** the 12 games, the live world, Grammar Gus, the Library, Buff Doge Gym (kept pieces moved first); Pet Finder and Pet Journal updated; pets shown on the Computer automatically | Her go |
| 2 | **Question integrity:** section 7 rules 1 to 7 in the shared question screen, quiz assignments and the pay paths (double pay, pay on Leave, Merge 'Em double streak) | Her go, Open Question 1 |
| 3 | **Learn/Play and the game standard:** sections 5 and 6, every game on the one helper, server clock, no student settings | Open Questions 6, 7 |
| 4 | **Math engine V2:** the pathway, nightly re-plan, mastery with speed, monthly checkpoints, the pace meter, bank coverage to grade 6 | Her go |
| 5 | **Fur Tokens:** the currency, earning, the wheel, the streak, interest, balance conversion | Open Questions 1, 2, 3, 5, 10 |
| 6 | **Marketplace V2 and game shops:** the Dashboard and Prizes tabs, Skip Question Pass on the question screen, game tabs; Sky Slap's shop finalized first, then each game | Open Questions 3, 4, 8, 9 |
| 7 | **Server checks:** tokens, spins, purchases, streak and interest through checked server functions; open database writes tightened; her integrity panel | Her go |
| Later | ELA strand; the V1 teacher-side audit | Her |

## 12. Watch-outs

- **Old data names removed things:** tasks, register rows, saved buildings and pets "at home". Every one must fall back to the Computer or the Arcade, never an error.
- **Math adaptivity must stay right while it is rebuilt.** Tests compare the old and new pickers before switching.
- **Phase 1 is large** (the world alone is about 14,000 lines). It ships in its own push and is checked on an iPad before anything else rides with it.
- **The 1-token-a-question rate makes every price about 100 times smaller than V1.** All prices are re-set together in Phase 5, so nothing is accidentally free or impossible.
