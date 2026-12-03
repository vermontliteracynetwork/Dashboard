---
title: "Teacher Portal Audit and Rebuild Plan"
subtitle: "Build Queue 847, December 3, 2026"
---

# 1. The short version

The teacher portal has grown one feature at a time, so the same job now lives in several places. Right now it has **20 teacher pages** reached from **6 top tabs and a 7-item More menu**, **625 emojis**, and the same tools repeated in 2 to 4 places (question sets, activities, streaks, prices, per-student settings). The settings that change the game sit right beside the daily tools that aides and specialists use.

This plan has five parts. Nothing gets built until you approve it.

1. **Six top tabs, each with its own row of subtabs:** Home, Students, Academics, Reports, Inbox, and a PIN-locked **Settings** tab. Game play settings and academics never share a tab.
2. **Home becomes a directory of cards.** The daily cards you picked (Create and assign work, Inbox and help, SEL check-ins) come first, then every other tool.
3. **One teacher view for everyone.** The provider portal folds into it. Anything that changes the game sits behind your PIN.
4. **Students start on the Computer.** The live world becomes a Computer app, Build Mode moves into the locked Settings, and nothing is deleted.
5. **Three question engines that adapt as students answer.** Math (upgrading the engine that already exists), UFLI phonics and Symbolic Grammar writing share one engine core. Math is built first. Phonics waits for your materials.

Section 8 lists the questions I need you to answer before building.

# 2. What is there now (the audit)

## 2.1 Every teacher page and how you reach it

| Tab today | Page | What is on it | Kind |
|---|---|---|---|
| Overview | Live Class Overview | A card per student (Chat, Bank, Lesson Plan, Live View, Pause assignments, Learn mode or Play mode), then 9 lines of art and sound credits | Daily |
| Students | Students | Add a student, delete a student, and an 8-section editor per student (name and streak, feature switches, Town Square, Piggy Bank, SEL tools, custom links, literacy focus, test resets) | Mixed: settings and daily |
| Academics | Assignments, Question sets, Math Curriculum | Assignment cards and the builder; Activities and Grammar Gus boards always shown at the bottom; question set library; Math (Home, Bridges, Illustrative, Assessments) | Daily academics |
| Inbox | Inbox | Everything, Azalea's log, Game Builder requests, Message students, prize receipts | Daily |
| Build Mode | Build Mode | The world editor (about 5,000 lines of code: catalog, terrain, plants, paint, regions, home lots, the Neighbors roster) | Game setting |
| Style | Style | Your character, the Neighbors' looks, and the student Style on or off switch | Game setting |
| More > Game | Game | 7 panels stacked on one long page: Economy, Grammar Gus settings, **Gus's Library (reading)**, **Gus report (academic)**, Cinema videos, Arcade games, Music; plus a Themes subtab (Plinko) | Game settings with academics mixed in |
| More > Achievements | Achievements | Badges (already paused in the code) | Game setting |
| More > Marketplace | Marketplace | Reward amounts, emote prices, new items (including furniture), the item list | Game setting |
| More > Scores | Scores | Quiz scores by student and subject | Daily report |
| More > Question reports | Question reports | Answers by game and by day, print and CSV | Daily report |
| More > SEL Check-Ins | Zones check-ins | Team report PDF, the check-in log, **and the Diary tools** | Daily |
| More > Supernature | Creature approvals | Hidden, Explore only, or Remix ok, for each creature | Game setting |
| (Overview card only) | Lesson Plan, Live View, Bank | Per-student pages with no tab of their own | Daily |
| (Game page only) | Grammar Gus Workboard | Reached only from one button on the Game page | Academics |
| (Start screen) | Provider portal | Reports for specialists, with a separate password | Reports |

## 2.2 The same tool in more than one place

- **Question sets: 4 places.** The Academics Question sets tab, the side panel of the assignment builder, the Lesson Plan's Content Sets tab (with its own importers), and the Math concept picker. There are also two different question set editors.
- **Activity Library: 3 places.** The "Create an activity" form appears twice.
- **Each student's plan: 2 places.** The Lesson Plan page and Academics > By Student show the same screen.
- **Streaks: 3 places.** Students, Bank, and Game > Economy.
- **Money and prices: 3 places.** Game > Economy, Marketplace, and Style (the price of a new animal).
- **Settings for one student: 4 places.** Students, the Overview card, a question set's student settings, and the Math assessment settings.
- **Grammar Gus is split.** Boards are in Academics; settings, the reading library and the report are in Game.
- **The Neighbors are edited in 2 places.** Build Mode's roster and Style.
- **SEL reports: 2 places.** The SEL Check-Ins team report and the provider portal.

## 2.3 Things in odd places

- The licensing credits fill the bottom of the Overview (Build Queue 854 moves them).
- Reading content (Gus's Library) and an academic report (Gus report) sit under Game.
- The Diary tools sit under SEL Check-Ins.
- Town Square switches and the Creative Island unlock sit in Students, not with the world.
- A testing tool that resets streaks, freezes and spins sits in every student's editor, where an aide could tap it.
- Achievements are already switched off in the code, but the page and the students' Badges widget are still there.

## 2.4 Design

- **625 emojis on teacher screens.** Build Mode 191, Academics 39, Style 36, the Activity Library 35, Lesson Plan 31, Inbox 26, and fewer elsewhere. The Math pages and the provider portal already have none.
- **Six different tab styles and three different fold-open styles.** Headings are inconsistent too: some have emojis, some do not.
- **Very long pages.** Game stacks 7 unrelated panels, a student's editor has 8 sections, and Build Mode is one giant screen.

## 2.5 Safety and access (important for aides)

- **The Teacher Area password is built into the page code.** Anyone who opens the browser's developer tools can read it, and the same goes for the provider portal's password. Neither one is a real lock.
- **The provider portal never checks the teacher sign-in,** even though a note in the code says it does.
- **Everyone who can open the Teacher Area can change everything:** prices, the world, the Marketplace, and deleting a student.

## 2.6 Live View (Build Queue 855)

The Live View button on each student card does **not** show the student's screen. It draws its own copy of the student's checklist and progress. A real mirror of the student's screen already exists, but only for Math assessments: the student's iPad sends a picture of its screen every 1.5 seconds, and you can freeze the screen, take control and draw on it. The fix is to use that same mirror for every student screen (section 5).

## 2.7 Where students land

Students sign in straight into **Town Square**, the 3D world. The Computer (the desktop of apps) is only reached from a desk in the world or from the menu. The Computer already has 27 apps, including Math, Literacy, the Arcade, Grammar Gus, Pet Finder, the Gym, Creaturemon and Game Builder.

# 3. What the research says

## How the tabs should be organized

- **One row of tabs in a fixed order, and subtabs that look different from the main tabs.** Tabs are for switching between views of the same thing (Nielsen Norman Group, "Tabs, Used Right", nngroup.com/articles/tabs-used-right; GOV.UK Design System, Service navigation and Tabs).
- **Group by the teacher's tasks, not by a magic number** like "7 plus or minus 2" (NN/g, "Number of items in a navigation menu"; Stephanie Walter, "Your menu doesn't need Miller's 7±2 rule").
- **Put rare or risky tools on their own screen** behind a clearly labeled door. This is called progressive disclosure (NN/g, "Progressive Disclosure").
- **Cards make a good directory.** Each card is a short snapshot you tap to open. Every card should be built the same way, and cards should never sit inside cards (NN/g, "Cards: UI-Component Definition"; Baymard Institute; Equinor and EU design systems).
- **Khan Academy's teacher dashboard is a good model.** It keeps daily work (classes and assignments), data (reports) and settings in separate areas (Khan Academy Help Center).

## How to keep settings safe

- **The more harm a change can do, the more steps it should take.** GitHub groups high-impact changes in a "danger zone" inside Settings, adds a confirm step for wide changes, and skips confirming anything that can be undone (GitHub Primer, "Delete" pattern).
- **Only ask "are you sure?" for things that cannot be undone,** and say exactly what will happen. Constant confirm boxes train people to click through them (NN/g, "Confirmation Dialogs").
- **Keep harmful options away from everyday ones** (NN/g, "Proximity of Consequential Options").
- **Classroom apps already work this way.** Google Classroom and ClassDojo have one owner who controls the class, and co-teachers who teach but cannot change ownership or delete (Google for Education; ClassDojo Help).
- **A PIN checked only in the browser is a speed bump, not real security** (OWASP Top 10, 2025: Broken Access Control ranks first). It stops accidents. Section 8, question 2 asks whether you also want the database to enforce it.

## Icons instead of emojis

- **Always show the word next to the icon.** People guessed what an icon meant 88% of the time when it had a label and 60% without one (NN/g, "Icon Usability"; UserTesting).
- **Emojis are unreliable in a professional screen.** They look different on Apple, Google and Windows, and screen readers read their long official names aloud (WordPress Trac #37486; University of Michigan-Flint accessibility guidance).
- **Use one matching set of outline icons.** The plan uses Lucide, a free set of line icons with the same stroke and size, built for screen readers (lucide.dev).

## Question engines that adapt

- **Mastery means about 80 to 90% right on a check.** Students below that get reteaching, then a fresh check (Slavin's review of Bloom's mastery learning).
- **Aim for about 80% right during practice** (Rosenshine, "Principles of Instruction").
- **Commercial programs track mastery skill by skill.** IXL scores 0 to 100 per skill, with 80 meaning proficient. Khan Academy moves through Familiar, Proficient and Mastered levels. DreamBox looks at a student's mistakes, not only whether the answer was right (IXL SmartScore Guide; Khan Academy Help; DreamBox).
- **There are simple, proven ways to estimate skill.** Elo, the chess rating idea, is simple and reliable for small programs (Pelánek, 2016, Computers and Education). Bayesian Knowledge Tracing, with mastery at 95%, is another (Corbett and Anderson, 1995; EDM 2025).
- **Only offer skills whose earlier skills are mastered, and step back to the earlier skill after mistakes.** ALEKS calls this the "outer fringe" (knowledge space theory, McGraw Hill).
- **Mix in review of old skills over time** (IES Practice Guide, Pashler et al., 2007). For students with autism, step-by-step prompting that keeps errors low works well (PMC 7343685).

## UFLI phonics

- **128 lessons in a set order, from simplest to hardest.** For example: lessons 1 to 34 alphabet, 42 to 53 digraphs, 54 to 62 VCe, 77 to 83 r-controlled vowels, 84 to 88 vowel teams (ufli.education.ufl.edu/foundations).
- **Each lesson follows 8 steps:** phonemic awareness, visual drill, auditory drill, blending, new concept, word work (reading and spelling), heart words, and connected text. The first four steps review earlier lessons (UFLI Foundations Pocket Reference).
- **Heart words stop being "heart" words.** A heart word becomes a regular word once its spelling has been taught (UFLI, "Irregular and High Frequency Words").
- **Assessment works as place, teach, then check.** The Placement Test sets the starting lesson, and weekly spelling checks decide whether to move on or reteach (UFLI Assessment guide, 2025).
- **Use sound-based decoding only,** with no guessing from pictures or context. The Reading League raised this as a caution about some UFLI materials.

## Writing (Symbolic Grammar)

- **Grammar taught on its own showed a negative effect (-0.32).** Sentence combining (+0.50) and strategy instruction (+0.82) worked (Graham and Perin, Writing Next, 2007). This supports Symbolic Grammar's approach of teaching grammar inside building sentences.
- **Short sentence activities that can be scored.** Examples are because/but/so, appositives, sentence combining, and expanding a sentence with who, what, when, where, why and how (The Writing Revolution, Hochman).
- **Release support step by step:** model it, guided practice, then on your own. Each student moves on when they meet the goal, not on a calendar (SRSD, Harris and Graham; What Works Clearinghouse; Saddler, 2018).

# 4. The new teacher portal

## 4.1 The tabs

Daily tabs are open to everyone who signs in. Settings needs your PIN.

| Top tab | Subtabs |
|---|---|
| **Home** | (one page of cards: section 4.2) |
| **Students** | Geoff, Xander, Azalea, then for the chosen student: **Today** (checklist, Learn or Play mode, Pause assignments) · **Live View** (the real screen) · **Chat** · **Bank** (bonus, subtract, skip passes) · **Plan** (today, week, history) |
| **Academics** | **Assignments** (create, active, upcoming, past, drafts) · **Library** (question sets and activities in one place, one editor) · **Math** (Bridges, Illustrative, Assessments) · **Phonics** (UFLI) · **Writing** (Symbolic Grammar, Grammar Gus boards) · **Reading** (Gus's Library) |
| **Reports** | **Scores** · **Question reports** · **Assessment growth** · **SEL check-ins** · **Provider reports** (the provider portal's reports, moved here) · **Grammar Gus report** |
| **Inbox** | **Help and notes** · **Prize receipts** · **Message students** · **Azalea's log** · **Game Builder requests** |
| **Settings** (lock icon, PIN) | **Game play** (economy and prices, Marketplace, Arcade games, Cinema, Music, Themes, Grammar Gus settings, Supernature) · **Characters** (Style and Neighbors, in one place) · **World** (Build Mode, Town Square switches, Creative Island) · **Student settings** (feature switches, SEL tools, custom links, literacy focus) · **Testing tools** (resets) · **Access** (your PIN, aide access) · **Credits** |

This is how each problem in section 2 gets fixed:

- **Game play and academics never share a tab.** Everything about the game is under Settings > Game play. Everything about learning is under Academics or Reports.
- **Each repeated tool keeps one home:**
  - Question sets and activities live only in Library. The assignment builder opens Library as a picker; it does not keep a second copy.
  - Streaks are set only in Bank, and the streak rules are set in Game play.
  - All prices are in Game play.
  - Neighbors are edited only in Characters.
- **The More menu goes away.** Its 7 items move into the tabs above.
- **The Achievements page is removed** (Build Queue 856).
- **Adding and deleting students is removed** (Build Queue 850). The three students are fixed. Azalea stays as she is now, as you asked.

## 4.2 Home: a directory of cards

- **Row 1, Today:** one card each for Geoff, Xander and Azalea. Each shows their status, streak, "needs you", and buttons for Live View, Chat and Plan.
- **Row 2, Daily** (large cards):
  - **Create an assignment**
  - **Inbox and help**, with its count
  - **SEL check-ins**, showing today's zones
- **Row 3, Tools:** Library, Math, Phonics, Writing, Reports, Message students, Scores.
- **Row 4, Settings:** one locked card. The Credits link sits at the very bottom.

Every card has the same layout: an icon, a title, one line saying what it does, and a count or status where it helps.

## 4.3 The PIN lock and the provider portal (Build Queue 849)

- **One sign-in for everyone,** so aides and specialists see the daily tabs and Reports, including the provider reports. The separate provider password goes away, and the old provider link opens Reports.
- **Settings asks for your PIN.** Once you enter it, Settings stays open on that laptop until you tap Lock or Exit, or after 30 minutes without use.
- **Daily tabs never change the game.** Anything left in them that could harm the game (delete forever, reset) gets a confirm step that names exactly what will happen.

## 4.4 No emojis (Build Queue 851)

All 625 teacher-side emojis are replaced. Each tab, subtab and card gets one Lucide outline icon beside its word: for example, a house for Home, a book for Academics, a chart for Reports, an envelope for Inbox, and a lock for Settings. There will be one tab style and one fold-open style across every teacher page.

# 5. Student side and other queued edits

- **848, students start on the Computer.**
  - Sign-in goes to the Computer instead of Town Square.
  - Town Square becomes a Computer app (a "Town" app). Opening it is the only way into the world.
  - The menu's Town Square item stays, but only opens the app.
  - Everything in the world stays: the Gym, Neighbors, pets and the shelter.
- **849, Build Mode moves into Settings > World.** It is hidden from the main tabs and still works.
- **854, credits get their own page,** at Settings > Credits with a link at the bottom of Home. The credits move into a data file so they are easy to add to.
- **855, Live View shows the real screen.**
  - The screen mirror built for Math assessments is switched on for every student screen, but only while you have Live View open, so it does not slow the iPads at other times.
  - You also get freeze, take control and draw.
  - The checklist sits beside the mirror, so you can still tick tasks off.
- **856, achievements are removed entirely:**
  - the Achievements page
  - the Badges app on the Computer
  - the badges in the Passport
  - all the code that awards badges
  - Grammar Gus's sticker book and the Cupcake Tycoon stickers
  - Section 8, question 5 asks about the Diary decoration stickers and the "Sticker of your choice" prize.
- **857, home and furniture leave the Marketplace.** The Furniture tab goes from the student Marketplace and the furniture item type from the teacher side. Furniture students already bought stays in their home.

# 6. The question engines

## 6.1 One engine core, three curricula

One shared core in the dashboard works the same way for every subject:

- **A skill map:** skills in order, each with the skills that come before it.
- **A skill estimate for each student on each skill,** updated after every answer using the Elo method above.
- **Rules for choosing the next question:**
  - Aim for about 80% right.
  - Only offer skills whose earlier skills are mastered.
  - Step back to an earlier skill after 2 misses in a row.
  - Mix in review of mastered skills about 1 question in 5.
  - Never repeat a recent question.
- **Mastery:** a skill counts as mastered at about 85% right over its last 10 answers, on at least 2 different days.
- **One teacher view for every subject:** a grid of skills for each student (not started, learning, mastered, needs review), plus a button to move a student up or back by hand.

The engine core is dashboard code. The Symbolic Grammar curriculum (the formulas and codes) still comes only from the shared Symbolic Grammar Engine, following your rule that only the engine is shared.

## 6.2 Math (built first, Build Queue 852)

The math engine you already have (846) tracks **one** number for each student, a grade level from 3.0 to 5.95, and picks questions near it. The upgrade:

1. **Skills, not one number.** Your Bridges and Illustrative concept directory becomes the skill map, and each concept gets its own estimate. A student can be strong in multiplication and still learning fractions.
2. **Earlier skills.** Each concept is linked to the ones that come before it, following the units' order in your books and the Illustrative "Check Your Readiness" items. After misses, the engine steps back to the earlier skill.
3. **A starting point from the Assessments.** The skill estimates start from each student's latest assessment, so practice begins where the test left off.
4. **Mistake types.** Where a multiple choice question has a known wrong answer (for example, adding instead of multiplying), the engine notes the mistake, and the report shows patterns.
5. **Teacher view.** The Math > Assessments tab gets a skill grid for each student next to the growth chart.

What stays the same: a starred question set still wins (your 262 rule), the 1 word problem in every 8 rule stays, and test mode stays separate.

## 6.3 UFLI phonics (designed now, built after your materials, Build Queue 853)

- **Skill map:** the UFLI lessons in order. Each lesson's skill is its new sound and spelling, with its heart words.
- **Starting point:** from the UFLI placement scores you already have, or a short placement check in the app.
- **A practice session that follows the UFLI routine:**
  1. A quick sound drill on earlier spellings
  2. Hearing a sound and picking its spelling
  3. Blending a word
  4. Reading and spelling words with today's spelling
  5. One heart word
  6. A short decodable sentence, read aloud with the human voice
- **Moving on:** after a passed spelling check like UFLI's weekly one. Otherwise the engine reteaches with more support.
- **Heart words** turn into regular words once their spelling's lesson is mastered.
- **Sounds only:** no picture or context guessing.
- **Your materials:** the scope and sequence, word lists, heart words and decodable sentences will be loaded from the files you send. The dashboard's current sound content stays as a backup.

## 6.4 Symbolic Grammar writing (built after math, Build Queue 853)

- **Skill map:** your master formula list, already in the Symbolic Grammar Engine. Its unit and skill numbers (1.1.1, 1.1.2, and on) give the order, and its formula codes (S1.A, S1.PN, and on) group the skills.
- **Four support levels for each formula,** following the SRSD idea of releasing support step by step:
  1. Sort the symbols on your model sentence
  2. Finish a half-built sentence
  3. Build a sentence from word cards
  4. Write your own
- **The engine's sentence checker scores each answer.** A student moves up a support level at about 80%, and moves to the next formula after mastering level 4. Too many misses drops them back a support level, then back to the earlier formula.
- **Review:** about 1 in 5 sentences is a mastered formula.

# 7. Build order after your approval

| Step | Queue item | What gets built |
|---|---|---|
| 1 | 849 | One teacher view with the PIN-locked Settings, the provider portal folded in, Build Mode moved |
| 2 | 850, 854 | The new tabs and subtabs, the Home card directory, one home for each repeated tool, adding students removed, the Credits page |
| 3 | 851 | Lucide icons replace every teacher emoji; one tab style |
| 4 | 848 | Students start on the Computer; the Town app |
| 5 | 855 | Live View mirrors the real screen |
| 6 | 856, 857 | Achievements removed; furniture out of the Marketplace |
| 7 | 852 | The math engine upgrade with the skill grid |
| 8 | 853 | Writing engine, then phonics once your UFLI files arrive |

Each step goes to your preview link on its own, waiting for your OK before main.

# 8. Questions for you

1. **The tab map in 4.1:** does it match how you think about your work? Should anything move between tabs?
2. **The PIN:** is a PIN checked in the browser enough to stop accidents? Or should the database also refuse game changes without it? That is stronger, but adds a little setup in Supabase.
3. **Aides and specialists:** should they see everything outside Settings (Students, Academics, Reports, Inbox)? Or should some daily tools, such as the Bank or Message students, also be yours only?
4. **Live View:** is a picture refreshed every 1.5 seconds fine? (A true video stream is more work and uses more of the iPad's battery.)
5. **Stickers:** should the Diary's decoration stickers and the "Sticker of your choice" real-world prize go too, or only stickers given as awards?
6. **Furniture students already own:** keep it in their homes (my suggestion), or remove it?
7. **UFLI:** which files will you send (scope and sequence, word lists, heart words, decodable text, placement scores)?
8. **Writing:** should the writing engine use your master list's units in order exactly, or do you want to pick a starting formula for each student?
