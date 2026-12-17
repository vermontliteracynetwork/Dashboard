# Retired games (V2 Phase 1, Build Queue 976 and 985, 2026-12-17)

These games were taken out of the Arcade for V2. Nothing was thrown away: the code is in `library/retired-games/<game>/` and its pictures and sounds are in `library/retired-assets/<game>/`.

| Game | What it was | Old link |
|---|---|---|
| Space Bowling | 3D bowling in space | /student/space-bowling |
| Bakery Match | Match-3 with bakery treats and a treat wheel | /student/bakery |
| Pet Show Ring | Show your pet in a ring | /student/pet-show |
| Rescue Shelter | Story game caring for shelter animals | /student/rescue-shelter |
| Doc Fishing | Fishing at the dock (fish were pet food) | /student/fishing-dock |
| Farm Grow | Plant and harvest (harvests were pet food) | /student/farm-grow |
| Lighthouse Signal | Guide ships with the lighthouse | /student/lighthouse |
| Gem Mine | Dig for gems | /student/gem-mine |
| Memory Match | Flip cards to find pairs | /student/memory-match |
| Plinko | Drop the ball (with the teacher's Plinko theme builder) | /student/plinko |
| Crossy Road | Hop across roads | /student/crossy |
| Christmas Cat Chase | Holiday chase game | /student/christmas-cat-chase |

## How to bring one back
1. Use `git log --follow` on a file in `library/retired-games/<game>/` to see where it lived, and move it back there (game pages were in `src/routes/student/`, `.ts` helpers in `src/lib/`, an `engine/` folder in `src/games/<game>/`, Plinko's `teacher/` files in `src/routes/teacher/` and `scripts/` in `scripts/`). Move its assets from `library/retired-assets/<game>/` back to `public/` the same way (cover files go back to `public/games/covers/` without the `cover-` prefix).
2. Add its card back to `NATIVE_GAME_CARDS` in `src/lib/nativeGames.ts`, its id to `NativeGameId` and `NATIVE_GAME_LABELS` in `src/types.ts`, and its route in `src/App.tsx` (take its path out of the redirect list there).
3. Run `npx tsc --noEmit -p tsconfig.app.json` and `npm run build`.

Old links to every retired game open the Arcade until then.
