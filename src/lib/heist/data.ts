// Holiday Heist, version 2 (Build Queue 909): the one quest data file. Her answers (Dec 9 2026) are the design: one
// mystery in chapters (a North Pole prologue, 10 real countries, a finale), a Suspect Board and Clue Notebook the
// students keep themselves, riddle hints, real flags, capitals and Christmas traditions, Detective Holly as the red
// herring, and an accusation with 3 reasons before January 4. Story bible: /mnt/project-files/Holiday_Heist_Story_v2.pdf.
// Clues are sprinkled over the whole quest (her rule: "nothing is all given at once"): each chapter opens on its own
// day and each daily challenge gives one clue. Answers are hashes only (hashes.ts, from docs/holiday-heist/answer-key.json).
import { HASHES } from './hashes';
import type {
  Ask, CharId, Clue, ContinentId, Country, Daily, ItemId, Line, PuzzleDef, Stop, StopId, SuspectId, ToyId,
} from './types';

export const QUEST_START = '2026-12-08';
export const QUEST_LAST_DAY = '2027-01-04';
export const DEFAULT_END = '2027-01-04T23:59:00';

const A = '/heist/';
export const SPR = (n: string) => `${A}chars/${n}.png`;
export const ITEM_PIC = (n: string) => `${A}items/item_${n}.png`;
export const DECO = (n: string) => `${A}deco/${n}.png`;
export const FLAG = (c: string) => (c === 'np' ? DECO('decor_11_star') : `${A}flags/${c}.png`);
const H = (id: string) => HASHES[id];

// ---------------------------------------------------------------- characters
export interface CharDef { name: string; pic: string; voice: string; rate: number; pitch: number }
const ch = (name: string, pic: string, voice: string, rate = 1, pitch = 1): CharDef => ({ name, pic: pic ? SPR(pic) : '', voice, rate, pitch });
export const CHARS: Record<CharId, CharDef> = {
  narrator: ch('Narrator', '', 'hh_narrator', 0.95),
  yoga: ch('Yoga', 'yoga', 'hh_yoga', 1.15, 1.3),
  azalea: ch('Azalea', 'azalea', 'hh_azalea', 0.9, 0.92),
  santa: ch('Santa', 'santa', 'hh_santa', 0.9, 0.75),
  chief: ch('Head Elf', 'elf', 'hh_chief', 0.95, 0.8),
  mrsclaus: ch('Mrs. Claus', 'mrsclaus', 'hh_mrsclaus', 0.95, 1.05),
  gingerbread: ch('Gingerbread Man', 'gingerbread', 'hh_ginger', 1.15, 1.1),
  snowman: ch('Chilly the Snowman', 'snowman', 'hh_snowman', 1.05, 1),
  grinch: ch('The Grinch', 'grinch', 'hh_grinch', 0.9, 0.85),
  gracie: ch('Gracie Grinch', 'gracie', 'hh_gracie', 1, 1.15),
  walnut: ch('Sergeant Walnut', 'walnut', 'hh_walnut', 1, 0.9),
  dasher: ch('Dasher', 'dasher', 'hh_dasher', 1.1, 1.2),
  rudolph: ch('Rudolph', 'rudolph', 'hh_rudolph', 0.9, 1.1),
  holly: ch('Detective Holly', 'holly', 'hh_holly', 0.95, 1),
  postelf: ch('Postmaster Moose', 'postelf', 'hh_chief', 0.95, 0.8),
  luz: ch('Doña Luz', 'luz', 'hh_animal', 1.05, 1.15),
  margot: ch('Margot', 'margot', 'hh_gracie', 1.05, 1.25),
  grandmere: ch('Grand-mère Odile', 'grandmere', 'hh_mrsclaus', 0.9, 1),
  becker: ch('Herr Becker', 'becker', 'hh_chief', 0.95, 0.85),
  peeper: ch('Window-Peeper', 'peeper', 'hh_ginger', 1.1, 1.1),
  befana: ch('La Befana', 'befana', 'hh_mrsclaus', 0.95, 0.95),
  abebe: ch('Abebe', 'abebe', 'hh_chief', 0.95, 0.9),
  rosa: ch('Lola Rosa', 'rosa', 'hh_mrsclaus', 0.95, 1),
  sato: ch('Mr. Sato', 'sato', 'hh_chief', 0.95, 0.9),
  matilda: ch('Matilda', 'matilda', 'hh_animal', 1.05, 1.1),
  goat: ch('A dancing goat', 'goat', 'hh_animal', 1.1, 1.2),
  penguin: ch('Penguins', 'penguin', 'hh_animal', 1.05, 1.2),
};

// The 8 cards on the Suspect Board, with what each one says and why they look suspicious at first.
export const SUSPECTS: SuspectId[] = ['gingerbread', 'snowman', 'grinch', 'gracie', 'walnut', 'dasher', 'rudolph', 'holly'];
export const SUSPECT_CARD: Record<SuspectId, { story: string; why: string }> = {
  gingerbread: { story: '"I was in Mrs. Claus\'s kitchen getting new icing buttons from 9:00 to 9:30."', why: 'Gingerbread crumbs were on the closet floor.' },
  snowman: { story: '"I was leading the conga line at the ball the whole time! Snow-tastic!"', why: 'A puddle and a carrot were on the closet floor.' },
  grinch: { story: '"I was home. Alone. Being grumpy. It\'s my hobby."', why: 'He was heard saying "Boots? Bah! Who needs them?"' },
  gracie: { story: '"I was wrapping a surprise for my cousin."', why: 'Red yarn was in the closet, and she says she was in there that night.' },
  walnut: { story: '"On guard at the toy shop door, 9:00 to 10:00, sir!"', why: 'He wears big black boots, and there was black boot polish in the closet.' },
  dasher: { story: '"I was in the photo booth making silly faces!"', why: 'He has hooves, he can fly, and he wore a blinking red party nose to the ball.' },
  rudolph: { story: 'A note on his stall door: "Asleep since 8:00. Do not disturb. Achoo."', why: 'Nobody saw him all night.' },
  holly: { story: '"On night patrol at the workshop."', why: 'She was near the closet at 9:20, and she keeps doing sneaky things.' },
};

// ---------------------------------------------------------------- items, toys, stickers
export interface ItemDef { name: string; pic: string; desc: string; use: string }
export const ITEMS: Record<ItemId, ItemDef> = {
  kit: { name: 'Detective Kit', pic: ITEM_PIC('detective_badge'), desc: 'A magnifying glass, plaster for casts, and the Snow Globe Phone.', use: 'Everything a detective needs.' },
  magnifier: { name: 'Magnifying Glass', pic: ITEM_PIC('decoder_ring'), desc: 'For looking very, very closely.', use: 'Look at the little things.' },
  globe: { name: 'Snow Globe Phone', pic: DECO('trinket_16_snow_globe'), desc: 'Shake it, and a suspect\'s face swirls up in the snow.', use: 'Call suspects from the Board.' },
  cast: { name: 'Plaster Hoof Cast', pic: ITEM_PIC('plaster_boot_print'), desc: 'A plaster cast of the print on the roof in Iceland. It is a split hoof.', use: 'Proof of what kind of feet the boot taker has.' },
  letter: { name: 'The Sorry Letter', pic: ITEM_PIC('password_scroll'), desc: 'The boot taker\'s letter from Canada. Very sniffly paper.', use: 'Compare its handwriting later.' },
  hay: { name: 'A Handful of Hay', pic: SPR('lm_hay'), desc: 'Left by the fireplace in Paris. It smells like a barn.', use: 'Who sleeps in hay?' },
  lantern: { name: 'Paper Star Lantern', pic: SPR('lm_lantern'), desc: 'A little parol the flier dropped in Ethiopia.', use: 'It came from the Philippines.' },
  sock: { name: 'Striped Hoof Sock', pic: DECO('trinket_09_striped_stocking'), desc: 'One small hoof sock in candy-cane stripes, from Tokyo.', use: 'Whose size is it?' },
  logbook: { name: 'Stable Logbook', pic: ITEM_PIC('stable_key'), desc: 'Every reindeer\'s comings and goings, from Holly\'s Detective Safe.', use: 'The last clue.' },
  boots: { name: "Santa's Boots", pic: ITEM_PIC('santas_boots'), desc: 'Black boots with gold buckles. Sniffed, just a little.', use: 'Back to Santa.' },
  hoofsocks: { name: 'Hoof Socks', pic: ITEM_PIC('hoof_boots'), desc: 'New hoof socks with candy-cane buckles. They never fall off.', use: 'Warm hooves forever.' },
};

export interface ToyDef { name: string; pic: string; where: string }
const TOY = (n: number) => `${A}toys/toy${n}.png`;
export const TOYS: Record<ToyId, ToyDef> = {
  telephone: { name: 'Telephone', pic: TOY(110), where: 'Canada' },
  skate: { name: 'Roller Skate', pic: TOY(153), where: 'Mexico' },
  kite: { name: 'Kite', pic: TOY(16), where: 'France' },
  car: { name: 'Toy Car', pic: TOY(20), where: 'Germany' },
  crystal: { name: 'Crystal', pic: TOY(283), where: 'Iceland' },
  castle: { name: 'Castle', pic: TOY(383), where: 'Italy' },
  truck: { name: 'Monster Truck', pic: TOY(48), where: 'Ethiopia' },
  dartboard: { name: 'Dartboard', pic: TOY(302), where: 'The Philippines' },
  handheld: { name: 'Handheld Game', pic: TOY(250), where: 'Japan' },
  watergun: { name: 'Water Toy', pic: TOY(226), where: 'Australia' },
  gift: { name: 'Gift Box', pic: TOY(429), where: 'Milestone chest, 5 dailies' },
  rocket: { name: 'Rocket', pic: TOY(504), where: 'Milestone chest, 10 dailies' },
  redrocket: { name: 'Red Rocket', pic: TOY(58), where: 'Milestone chest, 20 dailies' },
  cube: { name: 'Puzzle Cube', pic: TOY(87), where: 'All 10 Geography Gym country stickers' },
};
export const TOY_ORDER: ToyId[] = ['telephone', 'skate', 'kite', 'car', 'crystal', 'castle', 'truck', 'dartboard', 'handheld', 'watergun', 'gift', 'rocket', 'redrocket', 'cube'];

export const STICKERS: { id: string; name: string; pic: string }[] = [
  { id: 'wreath', name: 'Wreath', pic: DECO('decor_01_wreath') },
  { id: 'bell', name: 'Golden Bell', pic: DECO('decor_09_bell') },
  { id: 'star', name: 'Star', pic: DECO('decor_11_star') },
  { id: 'globe', name: 'Snow Globe', pic: DECO('trinket_16_snow_globe') },
  { id: 'gingerbread', name: 'Gingerbread', pic: DECO('trinket_13_gingerbread') },
  { id: 'cocoa', name: 'Cocoa', pic: DECO('trinket_19_cocoa') },
  { id: 'stocking', name: 'Stocking', pic: DECO('trinket_08_stocking') },
  { id: 'snowman', name: 'Snowman', pic: DECO('trinket_17_snowman') },
  { id: 'mistletoe', name: 'Mistletoe', pic: DECO('decor_12_mistletoe') },
  { id: 'candle', name: 'Candle', pic: DECO('decor_07_candle') },
  { id: 'sleigh', name: 'Golden Sleigh', pic: DECO('decor_10_silver_bell') },
  { id: 'globetrotter', name: 'Globe Trotter', pic: DECO('trinket_03_gold_bauble') },
];

// ---------------------------------------------------------------- the Atlas: 10 real countries (her answer 7: "real facts 100%")
export const CONTINENTS: Record<ContinentId, string> = { na: 'North America', sa: 'South America', eu: 'Europe', af: 'Africa', as: 'Asia', oc: 'Oceania', an: 'Antarctica' };
const C = (code: string, name: string, continent: ContinentId, capital: string, flagText: string, hello: string, food: string, fun: string, christmas: string, helloSay?: string, helloLang?: string): Country =>
  ({ code, name, continent, capital, flagText, hello, food, fun, christmas, helloSay, helloLang, flag: FLAG(code) });
export const COUNTRIES: Record<string, Country> = {
  np: { code: 'np', name: 'North Pole', continent: 'na', capital: 'No capital: it is frozen ocean in the Arctic', flagText: 'No flag. Just a star and a lot of snow.', hello: 'Story only', food: "Mrs. Claus's cookies", fun: 'Polar bears live in the Arctic.', christmas: "Santa's workshop, in our story.", flag: FLAG('np') },
  ca: C('ca', 'Canada', 'na', 'Ottawa', 'Red and white: a red maple leaf with 11 points in the middle, between 2 red bars on the sides.', '"Hello!" and "Bonjour!" (English and French)', 'Poutine, maple syrup, butter tarts', 'Canada has more lakes than any other country.', "Toronto's Santa Claus Parade began in 1905. In Newfoundland, people dress in silly disguises and visit their neighbors. That is called mummering. Canada Post gives Santa his own postal code: H0H 0H0.", 'Hello! Bonjour!'),
  mx: C('mx', 'Mexico', 'na', 'Mexico City', '3 tall stripes of green, white and red. In the middle, an eagle stands on a cactus holding a snake.', '"¡Hola!" (Spanish)', 'Tamales, buñuelos, hot chocolate', 'Mexico City was built on an old lake.', 'Las Posadas runs from December 16 to 24: walks from house to house that end with a piñata party. The poinsettia comes from Mexico, where it is called the flor de Nochebuena. In Oaxaca, the Night of the Radishes is on December 23.', 'Hola!', 'es-MX'),
  fr: C('fr', 'France', 'eu', 'Paris', '3 tall stripes: blue, white and red.', '"Bonjour!" (French)', 'Croissants, cheese, bûche de Noël', 'France makes hundreds of kinds of cheese.', 'Children leave their shoes by the fireplace for Père Noël to fill. In Provence, families set out 13 desserts on Christmas Eve. The bûche de Noël is a cake shaped like a log.', 'Bonjour!', 'fr-FR'),
  de: C('de', 'Germany', 'eu', 'Berlin', '3 wide stripes going across: black, red and gold.', '"Hallo!" (German)', 'Pretzels, gingerbread hearts called Lebkuchen', 'Germany made Christmas trees in homes popular.', 'Christmas markets fill the towns. The first printed Advent calendars were made here. On St. Nicholas Day, December 6, children leave a boot outside the door, and it fills up with treats.', 'Hallo!', 'de-DE'),
  is: C('is', 'Iceland', 'eu', 'Reykjavík', 'Blue, with a red cross wrapped in white. The cross sits a little to the left.', '"Halló!" (Icelandic)', 'Leaf bread (laufabrauð), smoked lamb', 'Iceland has volcanoes and glaciers, and green northern lights dance in the sky.', '13 Yule Lads visit on the 13 nights before Christmas, and children leave a shoe in the window. On Christmas Eve, everyone gets a book and reads all night. That is the Christmas book flood, Jólabókaflóð.', 'Halló!'),
  it: C('it', 'Italy', 'eu', 'Rome', '3 tall stripes: green, white and red.', '"Ciao!" (Italian)', 'Panettone, pasta, pizza', 'A whole colony of cats lives in the ancient ruins in Rome, cared for by volunteers.', 'Families set up a nativity scene called a presepe. On January 6, La Befana, a kind old woman on a broom, fills stockings with candy, or sugar coal. Panettone is a tall sweet bread.', 'Ciao!', 'it-IT'),
  et: C('et', 'Ethiopia', 'af', 'Addis Ababa', '3 stripes going across: green, yellow and red, with a blue circle in the middle holding a yellow star with 5 points.', '"Selam!" (Amharic)', 'Injera, a big soft flatbread, with stews', 'An old story says coffee was found when goats ate the berries and started dancing.', 'Christmas is called Genna and comes on January 7. Many people wear white and go to church very early. The Ethiopian calendar has 13 months.', 'Selam!'),
  ph: C('ph', 'The Philippines', 'as', 'Manila', 'Blue on top and red on the bottom, with a white triangle on the left. In the triangle: a golden sun with 8 rays and 3 small stars.', '"Kumusta!" (Filipino)', 'Bibingka, a rice cake', 'The Philippines is made of more than 7,000 islands.', 'The Christmas season starts in September, the longest in the world. Giant star lanterns called parols glow everywhere. Simbang Gabi is 9 dawn church services from December 16 to 24.', 'Kumusta!'),
  jp: C('jp', 'Japan', 'as', 'Tokyo', 'White, with one red circle in the middle: the rising sun.', '"Konnichiwa!" (Japanese)', 'Strawberry shortcake, sushi, ramen', 'Some islands in Japan have more cats than people.', 'Many families eat fried chicken and a strawberry shortcake at Christmas. The streets are covered in lights. Santa is called Santa-san.', 'Konnichiwa!', 'ja-JP'),
  au: C('au', 'Australia', 'oc', 'Canberra (not Sydney!)', 'Blue, with the Union Jack in the top corner and a big white star with 7 points under it. On the right is the Southern Cross: 5 white stars. 4 of them have 7 points, and the small one has 5. That is 6 stars on the whole flag.', '"G\'day!" (English)', 'Pavlova, prawns on the grill', 'Kangaroos can\'t hop backward.', 'Christmas is in summer, so families go to the beach and sing carols outside. A famous song has 6 white kangaroos pulling Santa\'s sleigh.', "G'day!", 'en-AU'),
};
export const QUEST_COUNTRIES = ['ca', 'mx', 'fr', 'de', 'is', 'it', 'et', 'ph', 'jp', 'au'];

// ---------------------------------------------------------------- clues (the Clue Notebook)
const K = (id: string, title: string, text: string, about: SuspectId[], from: string, herring?: boolean): Clue => ({ id, title, text, about, from, herring });
const CLUE_LIST: Clue[] = [
  // the closet (Prologue)
  K('c-print', 'A smudged frosty print', 'A frosty print on the closet floor, too smudged to read. A red maple leaf is stuck to it.', [], 'The closet'),
  K('c-crumbs', 'Gingerbread-looking crumbs', 'Crumbs on the closet floor. They look like gingerbread.', ['gingerbread'], 'The closet'),
  K('c-puddle', 'A puddle', 'A little puddle on the closet floor.', ['snowman'], 'The closet'),
  K('c-carrot', 'A carrot', 'A carrot on the closet floor. Is it a snowman\'s nose?', ['snowman'], 'The closet'),
  K('c-yarn', 'Red yarn', 'A strand of red yarn caught on a hook.', ['gracie'], 'The closet'),
  K('c-polish', 'Black boot polish', 'A smear of black boot polish on the floor.', ['walnut'], 'The closet'),
  K('c-clock', 'The clock stopped at 9:10', 'The closet clock stopped at 9:10. That must be when the boots were taken.', [], 'The closet'),
  // what the boot taker is like (one per country)
  K('c-ca', 'Glows red, flies at night', 'The boot taker glows red and flies at night. Seen over Ottawa, Canada, at 9:40. Their letter says SORRY. VERY COLD. ACHOO.', ['dasher', 'rudolph', 'holly'], 'Canada'),
  K('c-mx', 'Sneezes a LOT', 'The boot taker sneezed so hard in Mexico at 9:52 that the radishes rolled away. It has a cold.', ['snowman', 'grinch', 'rudolph'], 'Mexico'),
  K('c-fr', 'Hay in the boots: lives with hay', 'The boots were warmed by a fireplace in Paris at 10:01, and the boot taker left hay. They live somewhere with hay.', ['dasher', 'rudolph'], 'France'),
  K('c-de', 'Wanted WARM FEET', 'At a Berlin market at 10:06, the boot taker paid for cocoa in carrots and kept saying, "My feet are freezing." It was very tall, with pointy things on its head.', ['dasher', 'rudolph', 'grinch'], 'Germany'),
  K('c-is', 'SPLIT HOOVES', 'The print on the roof in Iceland, at 10:10, is a split hoof.', ['dasher', 'rudolph'], 'Iceland'),
  K('c-it', 'Flies with no sleigh and no broom', 'In Rome at 10:12, the boot taker flew all by itself, with no sleigh and no broom, sneezing the whole way.', ['dasher', 'rudolph'], 'Italy'),
  K('c-et', 'Its nose BLINKS', 'In Ethiopia at 10:15, the boot taker\'s nose was blinking on and off like a little lantern.', ['dasher', 'rudolph'], 'Ethiopia', true),
  K('c-ph', 'Flew home before midnight', 'In Manila at 10:45, the boot taker said, "I have to get home before anyone notices!" and zoomed north, to the North Pole.', ['rudolph', 'dasher'], 'The Philippines'),
  K('c-jp', 'Small striped hoof socks', 'In Tokyo at 10:55, the boot taker lost one small hoof sock, knitted in candy-cane stripes.', ['rudolph', 'dasher'], 'Japan'),
  K('c-au', 'Only BORROWED them, and is sorry', 'On an Australian beach at 11:05, the boot taker said, "Achoo! I\'m so sorry, I only meant to borrow them for one night."', ['rudolph'], 'Australia'),
  K('c-log', 'The stable logbook', "The stable logbook: Dasher's stall was empty from 9:00 to 9:20 and from 9:55 to 11:05. Rudolph's stall was empty from 8:55 to 11:30, even though his sign says \"Asleep since 8:00.\"", ['dasher', 'rudolph'], 'The Finale'),
  // Detective Holly's three sneaky moments (the red herring)
  K('c-holly1', 'Holly changed a time on the board', 'In Germany, Holly crossed something out on a photo of the Suspect Board and ran off. A time on Gracie\'s card changed from 9:01 to 9:10.', ['holly'], 'Germany', true),
  K('c-holly2', 'Holly took the hoof cast', 'In Italy, the plaster hoof cast went missing. Holly had it in her bag. She said, "It\'s safer with me."', ['holly'], 'Italy', true),
  K('c-holly2b', 'Holly wrote "R...?"', 'A torn page from Holly\'s notebook, found in her box in Rome. It only says: R...?', ['holly'], 'Italy'),
  K('c-holly3', 'Holly is meeting someone at the stable', 'In the Philippines: a note in Holly\'s handwriting. "Meet me at the stable. Bring cocoa. Don\'t tell anyone. H." The secret ink says PATROL LOG.', ['holly'], 'The Philippines', true),
  // alibis from the daily challenges
  K('c-snore', 'Yoga snored all night', "Yoga's Snore-o-Meter: he snored in the sock pile from 8:30 to 11:00 and never left. ASLEEP.", [], 'Daily: December 8'),
  K('c-crumbtest', 'The crumbs are sugar cookies', "Under the magnifying glass, the crumbs are 3-day-old sugar cookies from Santa's snack plate, not gingerbread.", ['gingerbread'], 'Daily: December 9'),
  K('c-clockscratch', 'Something tall bumped the clock', 'The closet clock was bumped at 9:10 by something tall, higher than an elf or a gingerbread man can reach.', ['gingerbread'], 'Daily: December 10'),
  K('c-puddletest', 'The puddle is melted frost and hay', 'The puddle test: it is melted frost with bits of hay in it, not melted snowman.', ['snowman'], 'Daily: December 11'),
  K('c-icing', 'Gingerbread was in the kitchen', "Mrs. Claus's order slips: the Gingerbread Man was in the kitchen getting icing buttons from 9:00 to 9:30.", ['gingerbread'], 'Daily: December 12'),
  K('c-songs', 'The conga played 9:04 to 9:16', 'The ball\'s song list: the Candy Cane Conga played from 9:04 to 9:16.', ['snowman'], 'Daily: December 13'),
  K('c-tag', "Gracie's gift tag says 8:30", 'The torn gift tag: "To my grumpy cousin. Love, Gracie. 8:30." Red socks she knitted were inside.', ['gracie', 'grinch'], 'Daily: December 14'),
  K('c-signout', 'The hallway sign-out sheet', "The Head Elf's sign-out sheet: Gracie left the closet hallway at 8:45. The Head Elf passed at 9:00, Holly at 9:20, and Mrs. Claus at 9:40.", ['gracie', 'holly'], 'Daily: December 15'),
  K('c-guardlog', "Walnut's guard log", 'Sergeant Walnut signed his guard log at the toy shop door at 9:00, 9:15, 9:30 and 9:45.', ['walnut'], 'Daily: December 16'),
  K('c-polishtest', "The polish is Santa's own", "The smear is Santa's own boot polish: black, peppermint smell, gold sparkles. And Walnut's boots are painted on. They don't come off.", ['walnut'], 'Daily: December 17'),
  K('c-grinchnote', "The Grinch's torn note", '"Boots? Bah! Who needs them? I\'d rather have warm socks. P.S. Don\'t tell anyone I\'m going to the ball."', ['grinch'], 'Daily: December 18'),
  K('c-ballphoto', 'The ball photo at 9:10', 'At 9:10, Chilly is leading the conga line, carrot nose on his face. In the corner, a dancer in a fake beard has green fingers.', ['snowman', 'grinch'], 'Daily: December 19'),
  K('c-beard', 'A fake beard with green fur', 'In the costume closet: a fake white beard covered in green fur. The Grinch was at the ball.', ['grinch'], 'Daily: December 20'),
  K('c-carrotbite', 'Reindeer bite marks on the carrot', 'The carrot has flat bite marks on the bottom only. Reindeer have no top front teeth. Chilly\'s own nose is still on his face.', ['snowman', 'dasher', 'rudolph'], 'Daily: December 21'),
  K('c-booth', 'Dasher in the photo booth', 'The photo strip: Dasher was in the photo booth from 9:02 to 9:19, wearing a blinking party nose.', ['dasher'], 'Daily: December 22'),
  K('c-knit', "Mrs. Claus's knitting list", '"Hoof socks for RUDOLPH: candy-cane stripes, size small. He keeps losing them!"', ['rudolph'], 'Daily: December 23'),
  K('c-radar', 'The red blip on the radar', "Santa's radar: a red blip left the North Pole at 9:12 and came back at 11:28.", [], 'Daily: December 24'),
  K('c-dance', 'Dasher won the dance contest', 'Dasher won the dance contest, dancing from 10:00 to 11:00 in front of everyone.', ['dasher'], 'Daily: December 26'),
  K('c-sign', 'The stable sign handwriting', 'The stable door sign ("Asleep since 8:00. Achoo.") is in the same handwriting as the Canada letter.', ['rudolph'], 'Daily: December 27'),
  K('c-vet', "The vet's list", '"Rudolph: a cold. Rest, cocoa, and keep those hooves WARM."', ['rudolph'], 'Daily: December 28'),
  K('c-sneeze', "Chilly's sneezes", 'Chilly sneezes snowflakes and says "Snow-bless me!" He never says "achoo."', ['snowman'], 'Daily: December 29'),
  K('c-patrol', "Holly's patrol sheet", 'Holly patrolled the workshop door at 9:00, the toy room at 9:10, the closet hallway at 9:20 and the paint room at 9:30.', ['holly'], 'Daily: December 30'),
  K('c-loop', 'The route is a loop', 'The boot taker went from the North Pole, around the world, and back. Gone for 138 minutes.', [], 'Daily: December 31'),
  K('c-hoofsize', 'A small reindeer hoof', 'The Iceland hoof print is small-reindeer size. Dasher\'s hooves are size large.', ['dasher', 'rudolph'], 'Daily: January 1'),
  K('c-gracie', 'Gracie saw the Grinch dancing', 'Gracie: "My cousin was dancing at the ball all night. He\'s a WONDERFUL dancer!"', ['grinch', 'gracie'], 'Daily: January 2'),
];
export const CLUES: Record<string, Clue> = Object.fromEntries(CLUE_LIST.map((c) => [c.id, c]));
export const CLUE_COUNT = CLUE_LIST.length;

// ---------------------------------------------------------------- the Snow Globe Phone (interviews)
const N = (text: string): Line => ({ who: 'narrator', text });
const Y = (text: string): Line => ({ who: 'yoga', text });
const Z = (text: string): Line => ({ who: 'azalea', text });
const L = (who: CharId, text: string): Line => ({ who, text });
const q = (question: string, a: Line[], more: Partial<Ask> = {}): Ask => ({ q: question, a, ...more });
// Questions open up as clues are found (needsClue), after the Grinch's e-card (needsEcard), or once a chapter is reached (from).
export const PHONE: Record<SuspectId, Ask[]> = {
  gingerbread: [
    q('Where were you at 9:10?', [L('gingerbread', "In Mrs. Claus's kitchen, getting new icing buttons! From 9:00 to 9:30. You can't catch me, because I was busy!")]),
    q('Why were gingerbread crumbs in the closet?', [L('gingerbread', "Those aren't MY crumbs! Mine are spicy. Sniff them! Actually, please don't sniff me. Yoga, put your nose away.")], { needsClue: 'c-crumbs' }),
    q('Could you reach the closet clock?', [L('gingerbread', 'The clock? It\'s way up high. I\'m 6 inches tall. I can\'t even reach the cookie jar. That\'s a cookie joke. Ha!')], { needsClue: 'c-clockscratch' }),
    q('Can you fly?', [L('gingerbread', 'I tried once. I jumped off the counter and landed in a pie. It was a very nice pie.')], { needsClue: 'c-ca' }),
  ],
  snowman: [
    q('Where were you at 9:10?', [L('snowman', 'Conga line! All night! You should have seen my hat. It was doing the cha-cha by itself! Snow-tastic!')]),
    q('Why was there a puddle in the closet?', [L('snowman', 'A puddle? Not mine! I\'m all here. Count me! One big snowball, one medium, one small. Ta-da!')], { needsClue: 'c-puddle' }),
    q('Is this your carrot?', [L('snowman', 'My nose is right here on my face! Boop! And I don\'t have teeth. I have coal buttons. They are very shiny.')], { needsClue: 'c-carrot' }),
    q('The boot taker sneezes a lot. Do you?', [L('snowman', 'Snow-bless me! When I sneeze, it snows. Want to see? Ah... ah... SNOW-BLESS ME! See? Snowflakes!')], { needsClue: 'c-mx' }),
  ],
  grinch: [
    q('Where were you at 9:10?', [L('grinch', "Oh, wonderful. A phone call. My favorite thing in the whole world. That's sarcasm. I was home being grumpy. It takes practice to be this good at it.")]),
    q('Are you sure you were home?', [L('grinch', 'Fine. I wasn\'t home. I was... somewhere. That\'s all I\'m saying.'), L('grinch', 'The card was nice, by the way. Don\'t make it weird.')], { needsEcard: true }),
    q('We found your torn note about the ball.', [L('grinch', 'That note is PRIVATE. Hmph. Okay. I went to the ball. I wore a disguise. It was a very good disguise.')], { needsClue: 'c-grinchnote' }),
    q('Is this your fake beard?', [L('grinch', 'Lots of people have green fur. ...Fine. Yes. I danced. I\'m a wonderful dancer. Tell no one.')], { needsClue: 'c-beard' }),
    q('Have you been sneezing?', [L('grinch', 'Bah-CHOO. Hmph. Only because Gracie keeps sending me flowers. I have allergies. To kindness.')], { needsClue: 'c-mx' }),
  ],
  gracie: [
    q('Where were you at 9:10?', [L('gracie', "Hello! Oh, I hope you're having the merriest day! I was in the closet earlier, but it's a SURPRISE for my cousin. Please don't tell him!")]),
    q('Is this your red yarn?', [L('gracie', 'Oh! Yes! It came off my knitting. I was hiding a present in there. I left long before the boots went missing, I promise!')], { needsClue: 'c-yarn' }),
    q('What time did you leave the closet?', [L('gracie', 'Right after I hid it! My tag says 8:30, and I was out of the hallway by 8:45. The Head Elf saw me go.')], { needsClue: 'c-tag' }),
  ],
  walnut: [
    q('Where were you at 9:10?', [L('walnut', 'On guard at the toy shop door, 9:00 to 10:00, sir! I sign my log every 15 minutes, sir!')]),
    q('Black boot polish was in the closet. Are those your boots?', [L('walnut', 'These boots, sir? They are PAINTED ON, sir! I couldn\'t take them off if I tried. I tried once. I fell over, sir.')], { needsClue: 'c-polish' }),
    q('Did anyone pass your door?', [L('walnut', 'Only a red glow in the sky, sir, around 9:12. It went up and away, very fast. I saluted it, sir. Just in case.')], { needsClue: 'c-ca' }),
  ],
  dasher: [
    q('Where were you at 9:10?', [L('dasher', 'In the photo booth making silly faces! Then I won the dance contest. Have you SEEN my hooves? They\'re fabulous.')]),
    q('The boot taker glows red. Your nose was red at the ball!', [L('dasher', 'That was a PARTY nose! It blinks! It came in a cracker. Isn\'t it marvelous? I\'ll lend it to you.')], { needsClue: 'c-ca' }),
    q('The boot taker has split hooves.', [L('dasher', 'So do 8 other reindeer, darling! But mine are the shiniest. And big, too. Size large, thank you very much.')], { needsClue: 'c-is' }),
  ],
  rudolph: [
    q('Where were you at 9:10?', [N('Nobody answers. The snow in the globe swirls into a stable door with a note on it.'), N('"Asleep since 8:00. Do not disturb. Achoo."')]),
    q('Rudolph, are you awake?', [N('A tiny sniffle. Then, very quietly:'), L('rudolph', 'Please... let me sleep a little more. My nose is stuffy. Achoo.')], { from: 'jp' }),
  ],
  holly: [
    q('Why are you following us?', [L('holly', "Detectives don't explain themselves.")]),
    q('Why did you change our board?', [L('holly', 'I go where the clues go.')], { needsClue: 'c-holly1' }),
    q('Why did you take our hoof cast?', [L('holly', "Maybe we're after the same thing.")], { needsClue: 'c-holly2' }),
    q('Who are you meeting at the stable?', [L('holly', "Bring cocoa when you come home. You'll see.")], { needsClue: 'c-holly3' }),
  ],
};
// The Grinch won't pick up in Germany until he gets a card (her plan: the e-card stays as a story step).
export const GRINCH_NO_CARD: Line[] = [L('grinch', 'Nobody ever sends me a card. Not that I care. I don\'t. Much.'), N('Click. He hung up. Maybe a card would help.')];

// ---------------------------------------------------------------- the chapters
const HOLLY_DE: Line[] = [
  N('Behind the cocoa stall, a red elf with a magnifying glass was holding a photo of YOUR Suspect Board. She had a marker.'),
  Y("Hey! That's OUR board!"),
  L('holly', "Detective Holly Jinglesworth. North Pole night patrol. I can't talk now."),
  N('And she ran off into the crowd.'),
  Z("Look at Gracie's card. Someone changed a time. It said 9:01. Now it says 9:10."),
  Y("She's messing with our clues! Or she's a very fast speller."),
];
const HOLLY_IT: Line[] = [
  N('Azalea opened the Detective Kit. The plaster hoof cast from Iceland was gone!'),
  Y("Somebody took our cast! I'll sniff them out."),
  N('Yoga followed the smell to a warm bakery. There was Holly, with the cast sticking out of her bag.'),
  Y("That's OURS!"),
  L('holly', "It's safer with me."),
  N('And she was gone again. She left a little locked box on the bakery counter.'),
  Z("She's hiding evidence. Or protecting it. I can't tell yet."),
];
const HOLLY_PH: Line[] = [
  N("Under Lola Rosa's workbench was a note in tiny, neat handwriting."),
  N('"Meet me at the stable. Bring cocoa. Don\'t tell anyone. H."'),
  Y("SHE'S WORKING WITH THE BOOT TAKER!"),
  Z("Or she really likes cocoa. I can't rule out either one."),
  N('The back of the note looked blank. Lola Rosa held it near the warm parol, and faint brown letters began to show.'),
];
const opts = (...c: string[]) => c;

export const STOPS: Record<StopId, Stop> = {
  np: {
    id: 'np', chapter: 0, title: 'The Night of the Jingle Bell Ball', place: 'np', opens: '2026-12-08', bg: 'closet', cast: ['yoga', 'azalea', 'chief', 'santa'],
    intro: [
      N('It was the night of the Jingle Bell Ball, and the North Pole was so sparkly that even the snow was showing off.'),
      N('At 9:00 p.m., Santa hung his boots in the sock closet so he could dance in his fuzzy slippers. At 9:15, he went back for them. The hooks were empty.'),
      L('santa', 'HO HO... NO! My boots are gone!'),
      N('The Head Elf ran in with his clipboard. In the middle of the sock pile, a dog was snoring. He had a sock on his head.'),
      L('chief', 'Aha! Dog fur on the boot box! Yoga, you are Suspect Number One!'),
      Y("BORK?! I'm not a boot taker, I'm a boot SNIFFER. It's very different. It's a hobby."),
      N('Azalea the cat stepped out from behind the coats.'),
      Z('My partner was asleep in that sock pile all night. He snores like a tuba. And look at this floor. That\'s a lot of clues for one closet.'),
      L('chief', 'Fine. You have until January 4 to solve this. Report to me who did it, and why.'),
    ],
    tasks: [
      { id: 'np-search', kind: 'puzzle', puzzle: 'np-search', label: 'Search the closet', detail: 'Find the 7 clues hiding in the closet', clues: ['c-print', 'c-crumbs', 'c-puddle', 'c-carrot', 'c-yarn', 'c-polish', 'c-clock'],
        after: [Z("Seven clues. I wrote every one in Yoga's Clue Notebook."), Y('I wrote one too. It says SNACK. That one is for later.')] },
      { id: 'np-lock', kind: 'puzzle', puzzle: 'np-lock', label: 'Open the evidence drawer', detail: 'Crack the sock lock', needs: ['np-search'], gives: ['kit', 'magnifier', 'globe'],
        after: [N('The drawer slid open. Inside was a Detective Kit: a magnifying glass, plaster for casts, and a snow globe.'), Z('That\'s no ordinary snow globe. It\'s a Snow Globe Phone. Shake it, and a suspect\'s face swirls up in the snow.')] },
      { id: 'np-board', kind: 'board', label: 'Meet the Suspect Board', detail: 'Open the Board tab at the bottom', needs: ['np-lock'],
        after: [Z('8 suspects. Every clue gets pinned under the suspect it might be about. You cross suspects out when the clues clear them. Nobody does it for you.'), Y("I'm FREE! Also, I'm not on the board. I'm on the TEAM.")] },
      { id: 'np-calls', kind: 'calls', label: 'Make your first calls', detail: 'On the Board, call the Grinch, Gracie and Chilly', calls: ['grinch', 'gracie', 'snowman'], needs: ['np-board'],
        after: [Z('Three stories. Now we check if the clues back them up.')] },
    ],
    outro: [Z('Look at the frosty print again. There is a red maple leaf stuck to it. Our boot taker\'s first stop!')],
    next: { riddle: "A leaf with 11 points, a flag of red and white. The boot taker's first stop was where the maple trees hold their syrup tight.", to: 'ca', options: opts('ca', 'jp', 'de', 'au', 'mx', 'fr'),
      hints: ['Read the flags in the Atlas the way a detective reads a footprint.', 'Red and white, with a leaf in the middle like a jewel.', 'Its capital sounds a little like an otter. Ottawa.'] },
    azaleaTip: 'Tap any clue in the Notebook to hear it again. Detectives reread.',
  },
  ca: {
    id: 'ca', chapter: 1, title: 'Canada: The Sorry Letter', place: 'ca', opens: '2026-12-10', bg: 'snow', props: ['lm_maple'], cast: ['yoga', 'azalea', 'postelf'], toy: 'telephone',
    intro: [
      N('The doghouse plane landed in Ottawa, the capital of Canada, right next to a mailbox shaped like a candy cane.'),
      Z("Canada Post gives Santa his own postal code. It's H0H 0H0."),
      Y('HO HO HO! They made his address a LAUGH!'),
      Z('Canada has more lakes than any other country in the world.'),
      Y('I will drink them all.'),
      N('A moose in a mail cap was sorting letters. He looked worried.'),
    ],
    tasks: [
      { id: 'ca-talk', kind: 'talk', label: 'Talk to Postmaster Moose', detail: 'Ask him what he saw', talk: { who: 'postelf', questions: [
        q('What did you see last night?', [L('postelf', 'A red light zigzagged over the Parliament building, right here in Ottawa. It was 9:40 on the dot. I checked my pocket watch.')]),
        q('Did it leave anything?', [L('postelf', "A letter, in my box. It got wet in the snow and tore into strips. And the paper is very sniffly. Like someone sneezed on it.")]),
        q('Does Santa really get mail here?', [L('postelf', 'More than a million letters a year! Every one gets an answer. That is a lot of HO HO HO.')]),
      ] } },
      { id: 'ca-flag', kind: 'puzzle', puzzle: 'ca-flag', label: 'Open the mail room', detail: 'The lock has a maple leaf on it', needs: ['ca-talk'] },
      { id: 'ca-sort', kind: 'puzzle', puzzle: 'ca-sort', label: 'Sort the letters', detail: 'Every letter goes to its country', needs: ['ca-flag'], gives: ['letter'],
        after: [Z('The letter with no capital on it. Smudged. Sniffly. That is our boot taker\'s letter.')] },
      { id: 'ca-code', kind: 'puzzle', puzzle: 'ca-code', label: 'Fix the torn letter', detail: 'Put the strips back in order', needs: ['ca-sort'], clues: ['c-ca'],
        after: [Y("SORRY? A sorry boot taker? That's the politest mystery I ever saw."), Z('Very cold, and a sneeze. Write it down, partner. And note the time: 9:40.')] },
    ],
    outro: [Z('The letter smells like spicy chocolate. And look: a red star-shaped flower is pressed inside it.')],
    next: { riddle: 'Find the land where the poinsettia was born, where an eagle stands on a cactus, and the radishes are carved for Christmas.', to: 'mx', options: opts('mx', 'it', 'ph', 'ca', 'et', 'au'),
      hints: ['A bird with a snake for lunch is painted on this flag.', 'Green, white and red, standing tall like candles, with an eagle in the middle.', 'Its capital shares its name, with "City" on the end.'] },
    azaleaTip: 'The Atlas tells you what every flag looks like. Read it closely.',
  },
  mx: {
    id: 'mx', chapter: 2, title: 'Mexico: The Night of the Radishes', place: 'mx', opens: '2026-12-12', bg: 'market', props: ['lm_taco'], cast: ['yoga', 'azalea', 'luz'], toy: 'skate',
    intro: [
      N('The plane landed in Mexico City, the capital, then took a quick hop to Oaxaca, just in time for the Night of the Radishes.'),
      N('People carve giant radishes into whole scenes: castles, animals, even angels.'),
      Z('Mexico is where the poinsettia comes from. Here they call it the flor de Nochebuena, the Christmas Eve flower.'),
      Y("I'm going to carve a radish of my own face."),
      N('It looked like a potato.'),
      N('A toucan with a carving knife waved them over. It was Doña Luz.'),
    ],
    tasks: [
      { id: 'mx-talk', kind: 'talk', label: 'Talk to Doña Luz', detail: 'Ask about her radishes', talk: { who: 'luz', questions: [
        q('What happened to your radishes?', [L('luz', 'Your flying friend sneezed so hard that every radish on my table rolled into the street! At 9:52 exactly. The church bell had just rung.')]),
        q('Did you see who it was?', [L('luz', 'Only a red glow and a very big sneeze. ACHOO! Like that, but bigger. "Salud!" I said. It said "Sorry!"')]),
        q('What is Las Posadas?', [L('luz', 'For 9 nights, from December 16 to 24, families walk from house to house singing. At the last house, there is a party with a piñata!')]),
      ] } },
      { id: 'mx-radish', kind: 'puzzle', puzzle: 'mx-radish', label: 'Put the radishes back', detail: 'Use the clues to find each table', needs: ['mx-talk'] },
      { id: 'mx-posadas', kind: 'puzzle', puzzle: 'mx-posadas', label: 'Follow the posada', detail: 'Knock on the doors in the song\'s order', needs: ['mx-radish'] },
      { id: 'mx-pinata', kind: 'puzzle', puzzle: 'mx-pinata', label: 'Open the piñata lock', detail: 'The code is on the flag', needs: ['mx-posadas'], clues: ['c-mx'],
        after: [N('The piñata cracked open. Inside was a note in the same sniffly handwriting: ACHOO! ACHOO! ACHOO!'), Z('Our boot taker has a cold. A big one.'), Y('Who else was sneezing at the ball? Check the board, partner.')] },
    ],
    outro: [N('Doña Luz found a tiny cheese crumb by her table, and a note that said "Merci."')],
    next: { riddle: 'Find the land where children leave their shoes by the fire for Père Noël, and the flag wears blue, white and red in 3 tall stripes.', to: 'fr', options: opts('fr', 'it', 'is', 'de', 'ca', 'ph'),
      hints: ['Merci is a thank you in a language that loves cheese.', 'Tall stripes, not a cross. The cross belongs to a colder land.', 'Its capital has a tall iron tower.'] },
    azaleaTip: 'Logic puzzles: start with the clue that tells you exactly where one thing goes.',
  },
  fr: {
    id: 'fr', chapter: 3, title: 'France: The Shoes by the Fire', place: 'fr', opens: '2026-12-14', bg: 'paris', props: ['lm_eiffel'], cast: ['yoga', 'azalea', 'margot', 'grandmere'], toy: 'kite',
    intro: [
      N('The plane landed in Paris, the capital, right under the Eiffel Tower.'),
      Z('In France, children leave their shoes by the fireplace for Père Noël to fill.'),
      Y('Shoes. By the fire. For strangers to touch. This is my DREAM.'),
      N('Yoga sniffed every shoe on the street. A French poodle sniffed him back.'),
      L('narrator', 'The poodle said "Bonjour." Yoga said "Bonjour." They were best friends now.'),
      N('A little girl named Margot ran up to them. She looked very puzzled.'),
    ],
    tasks: [
      { id: 'fr-match', kind: 'puzzle', puzzle: 'fr-match', label: 'A French lesson with Margot', detail: 'Match the French words to the pictures' },
      { id: 'fr-greet', kind: 'puzzle', puzzle: 'fr-greet', label: 'Greet Grand-mère', detail: 'She only opens the door to polite detectives', needs: ['fr-match'] },
      { id: 'fr-listen', kind: 'puzzle', puzzle: 'fr-listen', label: 'Understand Grand-mère', detail: 'Listen to her French sentence', needs: ['fr-greet'] },
      { id: 'fr-talk', kind: 'talk', label: 'Talk to Margot', detail: 'Ask about the fireplace', needs: ['fr-listen'], talk: { who: 'margot', questions: [
        q('What happened at your fireplace?', [L('margot', 'Someone left Santa-sized boots by our fireplace, warmed them up, and took them back! At 10:01. The clock on the mantel chimed once.')]),
        q('Did they leave anything?', [L('margot', 'This! A handful of hay. Grand-mère says it smells like a barn.')]),
        q('Do you leave your shoes out too?', [L('margot', 'Yes! Père Noël fills them with treats. My cat sleeps in mine, so I get a cat.')]),
      ] } },
      { id: 'fr-desserts', kind: 'puzzle', puzzle: 'fr-desserts', label: 'The 13 desserts', detail: 'Find the missing dessert for the music box', needs: ['fr-talk'], gives: ['hay'] },
      { id: 'fr-buche', kind: 'puzzle', puzzle: 'fr-buche', label: 'The bûche de Noël map', detail: 'Follow the frosting swirls to the fireplace', needs: ['fr-desserts'], clues: ['c-fr'],
        after: [Z('Hay. In the boots. The boot taker lives somewhere with hay.'), Y('I sleep in SOCKS. I am cleared. Again.')] },
    ],
    outro: [N('The music box played a song about a market and a pine tree.')],
    next: { riddle: 'Find the land of the very first printed Advent calendars, where on St. Nicholas Day children put a boot outside the door, and the flag goes black, red and gold.', to: 'de', options: opts('de', 'is', 'et', 'mx', 'au', 'jp'),
      hints: ['A country of BOOT people. Yoga\'s people.', 'Three stripes lying down for a nap: the dark one on top.', 'Its capital is Berlin.'] },
    azaleaTip: 'Who sleeps in hay? Look at your board.',
  },
  de: {
    id: 'de', chapter: 4, title: 'Germany: The Christmas Market', place: 'de', opens: '2026-12-16', bg: 'market', props: ['lm_tree', 'lm_stall'], cast: ['yoga', 'azalea', 'becker'], toy: 'car',
    intro: [
      N('The plane landed at a Christmas market in Berlin, the capital, full of wooden stalls, gingerbread hearts and twinkle lights.'),
      Z('Germany is where Christmas trees in homes became popular, and where the first printed Advent calendars were made.'),
      Z('On St. Nicholas Day, December 6, children here leave a boot outside their door. In the morning, it is full of treats.'),
      Y('So this whole country is BOOT people. These are my people.'),
      N('The cocoa seller, Herr Becker, was frowning at his cash box. It was full of carrots.'),
    ],
    tasks: [
      { id: 'de-talk', kind: 'talk', label: 'Talk to Herr Becker', detail: 'Ask about the carrots', talk: { who: 'becker', questions: [
        q('Who paid you in carrots?', [L('becker', 'A red glowing customer! Three hot cocoas at 10:06, and it paid in carrots. It kept saying, "My feet are freezing, my feet are freezing."')]),
        q('What did it look like?', [L('becker', 'Tall. Very tall. It had to duck under my sign. And it had pointy things on its head. A fancy hat, maybe?')]),
        q('Why do children here put boots out?', [L('becker', 'For St. Nicholas! He fills them with nuts and sweets. Mine always smelled like my feet, so he gave me extra peppermints.')]),
      ] } },
      { id: 'de-advent', kind: 'puzzle', puzzle: 'de-advent', label: 'The giant Advent calendar', detail: 'Open the doors in the right order', needs: ['de-talk'], clues: ['c-holly1'], after: HOLLY_DE },
      { id: 'de-ecard', kind: 'ecard', label: 'Send the Grinch a card', detail: 'Make a holiday e-card in the E-Cards app and send it. Save one for your family too!', needs: ['de-advent'],
        after: [L('grinch', '...Hmph. A card. For me. It\'s fine. It\'s actually very nice. I\'m putting it on my fridge. Don\'t make it weird.'), Z('He\'ll answer the Snow Globe Phone now. Call him from the Board.')] },
      { id: 'de-maze', kind: 'puzzle', puzzle: 'de-maze', label: 'Follow the cocoa footprints', detail: 'Through the market stalls', needs: ['de-ecard'], clues: ['c-de'],
        after: [Z('Warm feet. Our boot taker wanted warm feet. And it was tall, with pointy things on its head.'), Y('Pointy things... like a party hat? Or ANTLERS?')] },
    ],
    outro: [N('The carrots were wrapped in a page torn from a book.')],
    next: { riddle: 'Find the land where 13 Yule Lads visit before Christmas, everyone gets a book on Christmas Eve, and the flag has a red cross wrapped in white on blue.', to: 'is', options: opts('is', 'fr', 'au', 'ph', 'ca', 'jp'),
      hints: ['A book flood, but nobody gets wet.', 'A cross, not stripes. Red inside white, on a cold blue sea.', 'Its capital is Reykjavík, near the green northern lights.'] },
    azaleaTip: 'Someone was messing with our board. Keep an eye on Detective Holly.',
  },
  is: {
    id: 'is', chapter: 5, title: 'Iceland: The Perfect Print', place: 'is', opens: '2026-12-18', bg: 'ice', props: ['lm_iceberg'], cast: ['yoga', 'azalea', 'peeper'], toy: 'crystal',
    intro: [
      N('The plane landed in Reykjavík, the capital, in the snow. Green northern lights were dancing across the sky.'),
      Z('In Iceland, 13 Yule Lads visit on the 13 nights before Christmas. Children put a shoe in the window, and each Lad leaves a little gift.'),
      Z('They have names like Spoon-Licker, Door-Slammer and Window-Peeper.'),
      Y('I would like to be a Yule Lad. My name would be Snack-Sniffer.'),
      Z('And on Christmas Eve, everyone gets a book and reads all night. It is called the Christmas book flood.'),
      N('Azalea had never been happier.'),
    ],
    tasks: [
      { id: 'is-lads', kind: 'puzzle', puzzle: 'is-lads', label: 'Line up the Yule Lads', detail: 'Which Lad came which night?' },
      { id: 'is-talk', kind: 'talk', label: 'Talk to Window-Peeper', detail: 'He saw the roof', needs: ['is-lads'], talk: { who: 'peeper', questions: [
        q('What did you see on the roof?', [L('peeper', 'The boot taker landed on the bookshop roof at 10:10. It left one perfect print in the snow. I didn\'t touch it! I only peeped.')]),
        q('Why are you called Window-Peeper?', [L('peeper', 'I love peeking in windows to see the Christmas lights. And the cookies. Mostly the cookies.')]),
        q('What is the Christmas book flood?', [L('peeper', 'On Christmas Eve, everyone gets a book and reads all night with chocolate. It is the coziest night of the year.')]),
      ] } },
      { id: 'is-cast', kind: 'puzzle', puzzle: 'is-cast', label: 'Make a perfect cast', detail: 'Match the print', needs: ['is-talk'], gives: ['cast'], clues: ['c-is'],
        after: [Z('A split hoof. Not a boot, not a paw. A HOOF.'), Y('Check the board, partner. Who has hooves?')] },
      { id: 'is-books', kind: 'puzzle', puzzle: 'is-books', label: 'The book flood lock', detail: 'Put the books in order', needs: ['is-cast'],
        after: [N('The shelf swung open. Behind the books was a crumb of sweet bread, tall and fluffy.')] },
    ],
    outro: [Z('Sweet bread, tall and fluffy, with raisins. I know exactly where that comes from.')],
    next: { riddle: 'Find the land where a kind old woman on a broom fills stockings on January 6, where the sweet bread is tall, and the ancient ruins are full of cats.', to: 'it', options: opts('it', 'fr', 'mx', 'et', 'de', 'is'),
      hints: ['Green, white and red, standing tall. Not the one with the eagle.', 'The sweet bread is called panettone.', 'Its capital is the city of ruins: Rome.'] },
    azaleaTip: 'A clue can clear a lot of suspects at once. Do you trust this one?',
  },
  it: {
    id: 'it', chapter: 6, title: 'Italy: The Ruins Full of Cats', place: 'it', opens: '2026-12-20', bg: 'rome', props: ['lm_shop'], cast: ['yoga', 'azalea', 'befana'], toy: 'castle',
    intro: [
      N('The plane landed in Rome, the capital. In the ancient ruins in the middle of the city lives a whole colony of cats, cared for by friendly volunteers.'),
      Z('This is the greatest city in history.'),
      Y('There are so many cats. I am going to be very polite.'),
      Z('In Italy, families set up a nativity scene called a presepe. And on January 6, La Befana fills the stockings.'),
      N('La Befana herself was sitting by the ruins, eating a slice of panettone.'),
    ],
    tasks: [
      { id: 'it-talk', kind: 'talk', label: 'Talk to La Befana', detail: 'Ask what she saw', clues: ['c-it'], talk: { who: 'befana', questions: [
        q('Did you see the flier?', [L('befana', 'No sleigh. No broom. It flew all by itself at 10:12, sneezing the whole way. "Saluti!" I said. That means bless you.')]),
        q('Who are you?', [L('befana', 'La Befana! On the night of January 5, I fly on my broom and fill stockings. Good children get candy. Naughty children get coal, but my coal is made of sugar, so everyone wins.')]),
        q('What is that tall bread?', [L('befana', 'Panettone! Sweet bread with raisins. It is taller than your dog.'), Y('Nothing is taller than my dreams.')]),
      ] } },
      { id: 'it-presepe', kind: 'puzzle', puzzle: 'it-presepe', label: 'The tiny street scene', detail: 'Find the 3 figures that moved', needs: ['it-talk'] },
      { id: 'it-befana', kind: 'puzzle', puzzle: 'it-befana', label: "Plan La Befana's route", detail: 'Which chimney comes next?', needs: ['it-presepe'], clues: ['c-holly2'], after: HOLLY_IT },
      { id: 'it-cats', kind: 'puzzle', puzzle: 'it-cats', label: "Open Holly's box", detail: 'The ruin cats know the code', needs: ['it-befana'], clues: ['c-holly2b'],
        after: [N("Inside Holly's box was a torn page from her notebook. It only says: R...?"), Y('R... RUFF? Is it me? It is always me.'), Z('It is not you. But it is someone.')] },
    ],
    outro: [N('The torn page has a coffee bean stuck to it.')],
    next: { riddle: 'Find the land where the calendar has 13 months, Christmas comes on January 7, and the flag has a blue circle with a golden star on stripes of green, yellow and red.', to: 'et', options: opts('et', 'mx', 'it', 'au', 'ph', 'de'),
      hints: ['Where goats danced and coffee began.', 'Stripes lying down, with a blue coin and a star in the middle.', 'Its capital is high in the mountains: Addis Ababa.'] },
    azaleaTip: 'Holly keeps showing up. Is she a suspect, or something else?',
  },
  et: {
    id: 'et', chapter: 7, title: 'Ethiopia: The Coffee Ceremony', place: 'et', opens: '2026-12-22', bg: 'mountain', props: ['lm_acacia'], cast: ['yoga', 'azalea', 'abebe', 'goat'], toy: 'truck',
    intro: [
      N('The plane landed in Addis Ababa, the capital, high up in the mountains.'),
      Z('Ethiopia\'s calendar has 13 months. Christmas here is called Genna, and it comes on January 7.'),
      Y('13 months? That\'s an extra month of SNACKS.'),
      N('A coffee farmer named Abebe laughed. Behind him, a goat was doing a little dance.'),
    ],
    tasks: [
      { id: 'et-talk', kind: 'talk', label: 'Talk to Abebe', detail: 'Ask about the flier', talk: { who: 'abebe', questions: [
        q('When did the flier come by?', [L('abebe', 'At 10:15. Its nose was blinking on and off like a little lantern. Blink, blink, ACHOO.')]),
        q('Is it true goats found coffee?', [L('abebe', 'There is an old story! A goat herder named Kaldi saw his goats eat red berries and start dancing. Those berries were coffee.'), L('goat', 'Baaa-rista!')]),
        q('How do you celebrate Genna?', [L('abebe', 'Many people wear white and go to church very early in the morning, then share a big meal. Then we play a game called genna with sticks and a ball.')]),
      ] } },
      { id: 'et-calendar', kind: 'puzzle', puzzle: 'et-calendar', label: 'Room 1: the 13-month calendar', detail: 'When is Genna?', needs: ['et-talk'] },
      { id: 'et-coffee', kind: 'puzzle', puzzle: 'et-coffee', label: 'Room 2: the coffee ceremony', detail: 'Do every step in order', needs: ['et-calendar'] },
      { id: 'et-flag', kind: 'puzzle', puzzle: 'et-flag', label: 'Room 3: the flag lock', detail: 'The last door', needs: ['et-coffee'], clues: ['c-et'], gives: ['lantern'],
        after: [Z('A blinking nose. Hmm. Dasher wore a blinking party nose to the ball. This could be a trick.'), N('Abebe handed them a little paper star lantern the flier had dropped.')] },
    ],
    outro: [L('abebe', 'This kind of star lantern comes from far away, across the ocean. A country of more than 7,000 islands.')],
    next: { riddle: 'Find the land where Christmas starts in September, giant star lanterns glow, and the flag has a sun with 8 rays and 3 stars.', to: 'ph', options: opts('ph', 'jp', 'et', 'au', 'mx', 'is'),
      hints: ['The lantern is called a parol.', 'A white triangle holds a sun and three small stars. Blue above, red below.', 'Its capital is Manila.'] },
    azaleaTip: 'A clue that fits two suspects does not prove either one.',
  },
  ph: {
    id: 'ph', chapter: 8, title: 'The Philippines: The Star Lanterns', place: 'ph', opens: '2026-12-27', bg: 'market', props: ['lm_lantern'], cast: ['yoga', 'azalea', 'rosa'], toy: 'dartboard',
    intro: [
      N('The plane landed in Manila, the capital, glowing with giant star lanterns called parols.'),
      Z('The Philippines has the longest Christmas season in the world. It starts in September.'),
      Y('September, October, November, December... I need more paws.'),
      N('A lantern maker named Lola Rosa held up a parol with a missing point.'),
    ],
    tasks: [
      { id: 'ph-talk', kind: 'talk', label: 'Talk to Lola Rosa', detail: 'Ask about the lantern', talk: { who: 'rosa', questions: [
        q('Is this your lantern?', [L('rosa', 'It is a parol! I made it. Your flier bought it from me, then dropped it in a hurry.')]),
        q('What did the flier say?', [L('rosa', 'At 10:45 it said, "I have to get home before anyone notices!" And it zoomed north.')]),
        q('What is Simbang Gabi?', [L('rosa', 'Nine early morning church services, one each day from December 16 to 24. We go before the sun comes up, then eat warm bibingka.')]),
      ] } },
      { id: 'ph-parol', kind: 'puzzle', puzzle: 'ph-parol', label: 'Rebuild the parol', detail: 'Use the sighting times in your notebook', needs: ['ph-talk'], clues: ['c-holly3'], after: HOLLY_PH },
      { id: 'ph-simbang', kind: 'puzzle', puzzle: 'ph-simbang', label: 'Simbang Gabi lanterns', detail: 'Light all 9 lanterns', needs: ['ph-parol'] },
      { id: 'ph-lemon', kind: 'puzzle', puzzle: 'ph-lemon', label: "Holly's secret ink", detail: 'Find the two hidden words', needs: ['ph-simbang'], clues: ['c-ph'],
        after: [Z('PATROL LOG. Holly has a log. And the boot taker flew home to the North Pole before midnight.'), Y('Home? The boot taker LIVES at the North Pole?')] },
    ],
    outro: [N('The lantern frame was wrapped in a striped sock thread.')],
    next: { riddle: 'Find the land of the rising sun, where many families eat strawberry shortcake at Christmas, and the flag is a red circle on white.', to: 'jp', options: opts('jp', 'ca', 'et', 'is', 'ph', 'au'),
      hints: ['The simplest flag in the Atlas.', 'One red sun on white snow.', 'Its capital is Tokyo.'] },
    azaleaTip: 'Meta puzzle: the answer is already in your notebook.',
  },
  jp: {
    id: 'jp', chapter: 9, title: 'Japan: The Little Striped Sock', place: 'jp', opens: '2026-12-29', bg: 'tokyo', props: ['lm_torii'], cast: ['yoga', 'azalea', 'sato'], toy: 'handheld',
    intro: [
      N('The plane landed in Tokyo, the capital, which was covered in Christmas lights.'),
      Z('In Japan, many families eat fried chicken and a strawberry shortcake at Christmas.'),
      Z('Japan also has islands where cats outnumber people.'),
      N('Azalea said it very calmly, with her eyes very wide.'),
      Y('Japan has Shiba Inu dogs. They look like me if I were a fox. Very handsome.'),
      N('A baker named Mr. Sato waved from his shop.'),
    ],
    tasks: [
      { id: 'jp-talk', kind: 'talk', label: 'Talk to Mr. Sato', detail: 'Ask what he found', talk: { who: 'sato', questions: [
        q('What did the flier leave?', [L('sato', 'One small hoof sock, knitted in candy-cane stripes, on my windowsill at 10:55. It must have fallen off.')]),
        q('Why strawberry shortcake?', [L('sato', 'Red strawberries and white cream, like Santa! Many families here eat one at Christmas.')]),
        q('Are there really cat islands?', [L('sato', 'Yes! Some islands have more cats than people.'), Z('I am moving there.')]),
      ] } },
      { id: 'jp-lights', kind: 'puzzle', puzzle: 'jp-lights', label: 'The light display', detail: 'Turn on every light', needs: ['jp-talk'] },
      { id: 'jp-cake', kind: 'puzzle', puzzle: 'jp-cake', label: 'Stack the shortcake', detail: 'Bottom to top', needs: ['jp-lights'] },
      { id: 'jp-sock', kind: 'puzzle', puzzle: 'jp-sock', label: 'The sock size chart', detail: 'Whose sock is it?', needs: ['jp-cake'], gives: ['sock'], clues: ['c-jp'],
        after: [Z('Small hoof socks with candy-cane stripes. Someone knitted these. Who knits for everyone at the North Pole?')] },
    ],
    outro: [N('The sock has sand in it, and a sticker with a kangaroo.')],
    next: { riddle: 'Find the land where Christmas comes in summer, families sing carols on the beach, the capital is NOT the biggest city, and the flag has the Southern Cross.', to: 'au', options: opts('au', 'ph', 'jp', 'ca', 'is', 'mx'),
      hints: ['Kangaroos pull the sleigh in their Christmas song.', 'Blue, with stars that only the southern sky can see.', 'Its capital is Canberra. Everyone guesses Sydney.'] },
    azaleaTip: 'Some puzzles get easier after a daily challenge. Check your calendar.',
  },
  au: {
    id: 'au', chapter: 10, title: 'Australia: Christmas on the Beach', place: 'au', opens: '2026-12-31', bg: 'beach', props: ['lm_beachumbrella', 'lm_palm'], cast: ['yoga', 'azalea', 'matilda'], toy: 'watergun',
    intro: [
      N('The plane landed in Canberra, the capital.'),
      Z('Not Sydney. Everyone guesses Sydney.'),
      N('Then they flew to the beach, because in Australia, Christmas is in summer.'),
      Y('Kangaroos can\'t hop backward. I looked it up. I am a very good detective.'),
      N('A kangaroo named Matilda was building a sandcastle Christmas tree.'),
    ],
    tasks: [
      { id: 'au-talk', kind: 'talk', label: 'Talk to Matilda', detail: 'Ask about the flier', clues: ['c-au'], talk: { who: 'matilda', questions: [
        q('Did the flier stop here?', [L('matilda', 'At 11:05 it landed right here to warm its feet in the sand.')]),
        q('Did it say anything?', [L('matilda', 'It said, "Achoo! I\'m so sorry, I only meant to borrow them for one night." Then it flew north, crying a little. Poor thing.')]),
        q('What do you sing at Christmas?', [L('matilda', 'Carols on the beach! There is a song about 6 white kangaroos pulling Santa\'s sleigh, because reindeer get too hot here.')]),
      ] } },
      { id: 'au-cross', kind: 'puzzle', puzzle: 'au-cross', label: 'The Southern Cross', detail: 'The flag holds the code', needs: ['au-talk'] },
      { id: 'au-carol', kind: 'puzzle', puzzle: 'au-carol', label: 'The beach carol', detail: 'Put back the words the tide took', needs: ['au-cross'] },
      { id: 'au-gate', kind: 'puzzle', puzzle: 'au-gate', label: 'The notebook gate', detail: 'Answer with clue cards', needs: ['au-carol'],
        after: [Z('Hooves. No sleigh. Hay. That is a reindeer, partner. And it is flying home.'), Y('A REINDEER?! But which one?')] },
    ],
    outro: [Z('Every trail leads back home.')],
    next: { riddle: 'Back to where the snow never melts and the stars sit close. The last answer is waiting where the reindeer sleep.', to: 'home', options: opts('np', 'au', 'ca', 'is', 'jp', 'fr'),
      hints: ['Home is where the heart is. And the hay.', 'No flag here, only a star.', 'The North Pole.'] },
    azaleaTip: 'The notebook gate only opens with clue cards. Pick the ones that answer each question.',
  },
  home: {
    id: 'home', chapter: 11, title: 'The Finale: Teaming Up with Holly', place: 'np', opens: '2027-01-02', bg: 'stable', props: ['lm_hay', 'lm_barn'], cast: ['yoga', 'azalea', 'holly'],
    intro: [
      N('Back at the North Pole, Holly was waiting outside the Agency with three cups of cocoa.'),
      L('holly', 'I owe you an explanation. Ask me anything.'),
    ],
    tasks: [
      { id: 'fin-holly', kind: 'talk', label: 'Hear Holly out', detail: 'Ask her every question', talk: { who: 'holly', questions: [
        q('Why did you change Gracie\'s card?', [L('holly', 'Your note on Gracie\'s card said the boots went missing at 9:01. The closet clock says 9:10. I fixed your typo. You\'re welcome.')]),
        q('Why did you take our hoof cast?', [L('holly', 'The bakery was warm, and the cast was starting to melt. I keep evidence in a freezer bag. Here it is, good as new.')]),
        q('Who were you meeting at the stable?', [L('holly', 'Mrs. Claus. I think the boot taker is sick, so we were bringing cocoa. Detectives can be kind too.')]),
        q('What does "R...?" mean?', [L('holly', 'It is who I think did it. But a good detective proves it first. I have the last clue, the stable logbook. It\'s locked in my Detective Safe, and it takes three keys: a nose, a brain and a notebook. I can\'t open it alone.')]),
      ] },
        after: [Y("So you're not a boot taker?"), L('holly', "I'm a boot FINDER. Like you're a boot sniffer. We should be partners."), Y('I like her.'), Z("I've liked her since Italy."), N('That was not true. But it was nice.')] },
      { id: 'fin-nose', kind: 'puzzle', puzzle: 'fin-nose', label: "The first key: Yoga's nose", detail: 'Which stall smells like the boots?', needs: ['fin-holly'] },
      { id: 'fin-brain', kind: 'puzzle', puzzle: 'fin-brain', label: "The second key: Azalea's brain", detail: 'When did the boot taker leave and come back?', needs: ['fin-nose'] },
      { id: 'fin-notebook', kind: 'puzzle', puzzle: 'fin-notebook', label: 'The third key: your notebook', detail: 'Prove it with clue cards', needs: ['fin-brain'], gives: ['logbook'], clues: ['c-log'],
        after: [N('The safe clicked open. Inside was the stable logbook.'), Z("Dasher's stall was empty from 9:00 to 9:20 and from 9:55 to 11:05. That matches the photo booth and the dance contest."), Z('And one stall was empty from 8:55 to 11:30, even though its sign says "Asleep since 8:00."'), Z('Every clue is on the board. Now it is your turn, detective.')] },
    ],
    outro: [Z('Who borrowed Santa\'s boots? Pick a suspect and your 3 best clue cards, then send your accusation before January 4.')],
    azaleaTip: 'Three reasons. Pick the clues that only fit one suspect.',
  },
};
export const STOP_ORDER: StopId[] = ['np', 'ca', 'mx', 'fr', 'de', 'is', 'it', 'et', 'ph', 'jp', 'au', 'home'];
export const nextStopOf = (s: StopId): StopId | undefined => STOPS[s].next?.to;

// A wrong flag gets a silly landing and another try (her answer 6: "a lot of trial and error").
export const WRONG_LANDING: Record<string, Line[]> = {
  ca: [N('The plane landed in a snowbank in Canada. A moose looked at Yoga. Yoga looked at the moose.'), Y('Sorry! Wrong country!'), N('The moose said sorry too. Everyone in Canada says sorry. Back to the plane.')],
  mx: [N('The plane landed in Mexico, right in the middle of a mariachi band. Yoga got a tiny sombrero.'), Z('Lovely hat. Wrong country. Read the riddle again.')],
  fr: [N('The plane landed in Paris. A poodle gave Yoga a very fancy haircut.'), Y('Ooh la la. But the riddle doesn\'t fit.')],
  de: [N('The plane landed in a German Christmas market. Yoga ate three pretzels before Azalea could stop him.'), Z('Pretzels are not clues. Try again.')],
  is: [N('The plane landed on a glacier in Iceland. Yoga slid all the way down on his tummy.'), Y('WHEEE! Wait. Wrong place.')],
  it: [N('The plane landed in Rome, and 40 cats climbed into it.'), Z('I could stay forever. But the riddle says no.')],
  et: [N('The plane landed in Ethiopia, next to a goat that was dancing.'), Y('I can dance too!'), N('He could not. Back to the plane.')],
  ph: [N('The plane landed in the Philippines and got wrapped up in a giant star lantern.'), Z('Beautiful. Also wrong. Read the riddle again.')],
  jp: [N('The plane landed in Tokyo, right next to a cat cafe.'), Z('Do NOT tell me to leave.'), N('Yoga told her to leave. Wrong country.')],
  au: [N('The plane landed on a beach in Australia. A kangaroo hopped by. It did not hop backward.'), Y('Wrong country! But nice sand.')],
  np: [N('The plane landed back at the North Pole. The Head Elf tapped his clipboard.'), L('chief', 'Already? The trail is not finished yet.')],
};

// The Grand Reveal (her answer 10: "a little screen that reveals who done it"), started from her page.
export const REVEAL: Line[] = [
  N('Everyone gathered at the Reindeer Stable. Even the Grinch. Drum roll, please.'),
  N('The stable door creaked open.'),
  N('Curled up in the hay, wearing Santa\'s boots stuffed with hay, was Rudolph. His nose blinked on.'),
  L('rudolph', "I'm so sorry. I had a cold, and my hooves were SO cold, and the boots were SO warm. I only meant to borrow them for one night."),
  L('rudolph', 'Then everyone thought it was Yoga, and I was too embarrassed to say anything. Achoo.'),
  L('santa', 'HO HO HO! Rudolph, you just had to ask!'),
  N('Mrs. Claus gave Rudolph four new hoof socks with little candy-cane buckles, so they will never fall off again.'),
  N('The Head Elf gave Yoga a sticker that said BEST DETECTIVE DOG. Holly joined the Agency.'),
  N('The Grinch admitted he loves dancing. Gracie gave him his red socks. And everybody danced. Even the Grinch.'),
  L('grinch', 'I am NOT smiling.'),
  N('He was smiling.'),
];

// ---------------------------------------------------------------- puzzles
const PZ: PuzzleDef[] = [
  // Prologue
  { id: 'np-search', type: 'search', title: 'Search the closet', prompt: 'Tap everything in the closet that could be a clue. There are 7. Some things are just closet stuff.',
    hints: ['Seven small secrets hide in plain sight. Look low, look high, look left and right.', 'One clue ticks no more. One clue is wet. One is orange and crunchy.', 'Check the floor by the door, the wall by the coats, and the hook with a string.'],
    data: { things: [
      { id: 'print', label: 'A smudged frosty print with a maple leaf', x: 210, y: 176, r: 18, art: 'print', clue: true },
      { id: 'crumbs', label: 'Crumbs that look like gingerbread', x: 112, y: 182, r: 14, art: 'crumbs', clue: true },
      { id: 'puddle', label: 'A little puddle', x: 268, y: 186, r: 18, art: 'puddle', clue: true },
      { id: 'carrot', label: 'A carrot', x: 60, y: 178, r: 14, art: 'carrot', clue: true },
      { id: 'yarn', label: 'Red yarn on a hook', x: 250, y: 46, r: 14, art: 'yarn', clue: true },
      { id: 'polish', label: 'Black boot polish', x: 160, y: 188, r: 14, art: 'polish', clue: true },
      { id: 'clock', label: 'The closet clock, stopped at 9:10', x: 160, y: 30, r: 16, art: 'clock', clue: true },
      { id: 'socks', label: 'Just socks. Lots of socks. Yoga is sleeping in them.', x: 110, y: 128, r: 22, art: 'socks' },
      { id: 'coat', label: "Santa's spare coat. Not a clue. Very cozy.", x: 40, y: 80, r: 22, art: 'coat' },
      { id: 'hat', label: 'An elf hat. The Head Elf says it is his. Not a clue.', x: 290, y: 100, r: 16, art: 'hat' },
    ] } },
  { id: 'np-lock', type: 'code', title: 'The sock lock', prompt: 'The lock shows a candy cane, a window, a snowflake and a sock. Tap every one you can find in the closet, and the lock counts them for you. Then press Open the lock.', ans: H('np-lock'),
    data: { scene: 'cell', slots: 4, count: ['cane', 'window', 'flake', 'sock'], labels: [DECO('trinket_05_candy_cane'), 'window', DECO('trinket_15_snowflake'), DECO('trinket_08_stocking')] },
    hints: ['Count what hangs, count what shines, count what falls, count what binds a sleepy dog.', 'Snow falls outside the window, but some flakes were painted on the floor.', 'A sock can sit on a basket, or on a dog\'s head.'] },
  // Canada
  { id: 'ca-flag', type: 'choice', title: 'The maple leaf lock', prompt: 'The lock asks: "How many are the points on my leaf, plus the red bars at my sides?" Look at the flag, then pick the answer.', ans: H('ca-flag'), data: { flag: 'ca', options: [{ id: 'n11', label: '11' }, { id: 'n12', label: '12' }, { id: 'n13', label: '13' }, { id: 'n15', label: '15' }] },
    hints: ['The leaf has more points than your fingers, but not by many.', 'Two red walls stand guard on either side of the white.', 'Add the points of the leaf to the walls that hold it.'] },
  { id: 'ca-sort', type: 'logic', title: 'Sort the letters to Santa', prompt: 'Each letter has only a capital city on it. Put each letter in its country\'s slot. One letter has no capital at all.', ans: H('ca-sort'),
    data: {
      clues: ['Every letter goes to the country whose capital is written on it.', 'The letter with no capital goes in the mystery pile.', 'Not sure? The Atlas lists every capital.'],
      items: [{ id: 'rome', label: 'To: Rome' }, { id: 'tokyo', label: 'To: Tokyo' }, { id: 'smudge', label: 'To: ...ACHOO (smudged)' }, { id: 'reykjavik', label: 'To: Reykjavík' }, { id: 'paris', label: 'To: Paris' }, { id: 'berlin', label: 'To: Berlin' }, { id: 'mexicocity', label: 'To: Mexico City' }],
      slots: [{ id: 'mx', label: 'Mexico', pic: FLAG('mx') }, { id: 'fr', label: 'France', pic: FLAG('fr') }, { id: 'de', label: 'Germany', pic: FLAG('de') }, { id: 'is', label: 'Iceland', pic: FLAG('is') }, { id: 'it', label: 'Italy', pic: FLAG('it') }, { id: 'jp', label: 'Japan', pic: FLAG('jp') }, { id: 'mystery', label: 'Mystery pile' }],
    },
    hints: ['A capital is the city where a country keeps its leaders, like a heart keeps the beat.', 'The city of cats is Italian, and the city of lights is French.', 'The sniffly letter has no city at all.'] },
  { id: 'ca-code', type: 'logic', title: "The boot taker's torn letter", prompt: 'The letter got wet in the snow and tore into 4 strips. Put the strips back in order to read it.', ans: H('ca-code'),
    data: {
      clues: ['A polite boot taker says sorry first.', 'The sneeze comes last, of course.', 'VERY sits right before COLD.'],
      items: [{ id: 'very', label: 'VERY' }, { id: 'achoo', label: 'ACHOO.' }, { id: 'sorry', label: 'SORRY.' }, { id: 'cold', label: 'COLD.' }],
      slots: [{ id: 'l1', label: 'Strip 1 (top)' }, { id: 'l2', label: 'Strip 2' }, { id: 'l3', label: 'Strip 3' }, { id: 'l4', label: 'Strip 4 (bottom)' }],
    },
    hints: ['Manners first, sneezes last.', 'SORRY goes on top, and ACHOO goes on the bottom.', 'The two left over go in the middle: VERY, then COLD.'] },
  // Mexico
  { id: 'mx-radish', type: 'logic', title: 'Put the radishes back', prompt: 'Four radish carvings rolled off four tables. Use the clues to put each one back.', ans: H('mx-radish'),
    data: {
      clues: ['The castle is not next to the donkey.', 'The angel is at one end of the row.', 'The rooster is somewhere to the left of the castle.', 'The donkey is at Table 2.'],
      items: [{ id: 'castle', label: 'Radish castle' }, { id: 'angel', label: 'Radish angel' }, { id: 'donkey', label: 'Radish donkey' }, { id: 'rooster', label: 'Radish rooster' }],
      slots: [{ id: 't1', label: 'Table 1 (left)' }, { id: 't2', label: 'Table 2' }, { id: 't3', label: 'Table 3' }, { id: 't4', label: 'Table 4 (right)' }],
    },
    hints: ['Start with the radish who knows exactly where it sits.', 'A castle hates a donkey\'s company, so it hides far away.', 'The ends of the row are the easiest seats to fill.'] },
  { id: 'mx-posadas', type: 'order', title: 'Follow the posada', prompt: 'Doña Luz sings the posada song. Knock on the doors in the order the verses say.', ans: H('mx-posadas'),
    data: { need: 5, clues: [
      'Verse 1: "First we knock where a star hangs high, to lead the walk across the sky."',
      'Verse 2: "Then the window with the Christmas Eve flower, red and bright at this late hour."',
      'Verse 3: "Then the roof the color of the flag\'s right stripe."',
      'Verse 4: "Then the door as blue as the sea."',
      'Verse 5: "Last, the gate the color of the flag\'s left stripe, where the party starts and the piñata is ripe."',
    ], items: [
      { id: 'whitedoor', label: 'A white door', color: '#f7f2e6' }, { id: 'greengate', label: 'A green gate', color: '#2e9e4f' }, { id: 'star', label: 'A door with a star', color: '#e8b04a' },
      { id: 'bluedoor', label: 'A blue door', color: '#3a6ee6' }, { id: 'yellow', label: 'A yellow house', color: '#ffd84a' }, { id: 'poinsettia', label: 'A window with a poinsettia', color: '#c8102e' },
      { id: 'redroof', label: 'A red roof', color: '#a3121f' }, { id: 'cactus', label: 'A cactus pot', color: '#5aa35a' },
    ] },
    hints: ['The Christmas Eve flower has a Spanish name. Doña Luz told you what it is.', 'Mexico\'s flag reads green, white, red, from left to right.', 'Right stripe for the roof, left stripe for the gate.'] },
  { id: 'mx-pinata', type: 'choice', title: 'The piñata lock', prompt: 'The lock says: "My first number is how many main colors Mexico\'s flag has: green, white and red. My second number is how many animals are in its middle."', ans: H('mx-pinata'), data: { flag: 'mx', options: [{ id: 'c31', label: '3 colors, 1 animal' }, { id: 'c32', label: '3 colors, 2 animals' }, { id: 'c22', label: '2 colors, 2 animals' }, { id: 'c42', label: '4 colors, 2 animals' }] },
    hints: ['Green, white and red: count them on your fingers.', 'A bird is having lunch. Its lunch counts too.', 'An eagle and the snake it holds: 2 animals.'] },
  // France
  { id: 'fr-match', type: 'pairs', title: 'A French lesson', prompt: 'Margot teaches you some French. Tap a word to hear it, then tap its picture.',
    data: { pairs: [
      { word: 'la botte', say: 'la botte', pic: SPR('lm_boots'), en: 'the boot' },
      { word: 'la neige', say: 'la neige', pic: DECO('trinket_15_snowflake'), en: 'the snow' },
      { word: 'le chat', say: 'le chat', pic: SPR('azalea'), en: 'the cat' },
      { word: 'le chien', say: 'le chien', pic: SPR('yoga'), en: 'the dog' },
      { word: 'le sapin', say: 'le sapin', pic: DECO('decor_05_pine_tree'), en: 'the fir tree' },
    ] },
    hints: ['Chat sounds like "shah." A cat would approve.', 'Botte sounds like a boot that lost its ending.', 'Neige is what falls in winter.'] },
  { id: 'fr-greet', type: 'choice', title: 'Greet Grand-mère', prompt: 'Grand-mère Odile only opens the door to someone who greets her properly. What do you say?', ans: H('fr-greet'),
    data: { options: [{ id: 'salut', label: 'Salut!', say: 'Salut!' }, { id: 'bonjour', label: 'Bonjour, Madame!', say: 'Bonjour, Madame!' }, { id: 'bonnenuit', label: 'Bonne nuit!', say: 'Bonne nuit!' }, { id: 'aurevoir', label: 'Au revoir!', say: 'Au revoir!' }], fr: true },
    hints: ['One of these is for friends, one is for bedtime, and one is for leaving.', 'A grandmother deserves a "good day" and a title.', 'Madame is the polite word for a lady.'] },
  { id: 'fr-listen', type: 'choice', title: 'What did Grand-mère say?', prompt: 'Grand-mère says one sentence in French. Listen, then pick the picture it means.', ans: H('fr-listen'),
    data: { audio: 'Le renne a froid aux pieds.', options: [{ id: 'chat', label: 'A hungry cat', pic: SPR('azalea') }, { id: 'renne', label: 'A reindeer with cold feet', pic: SPR('dasher') }, { id: 'chien', label: 'A dog in the snow', pic: SPR('yoga') }, { id: 'pere', label: 'Santa in a hat', pic: SPR('santa') }] },
    hints: ['Froid is a word you feel in winter.', 'Pieds are what you stand on.', 'Renne sounds a lot like the animal that pulls a sleigh.'] },
  { id: 'fr-desserts', type: 'choice', title: 'The 13 desserts', prompt: 'In Provence, families set out 13 desserts on Christmas Eve. The table already has 12, and figs are one of them. The music box asks: "I am sweet and brown, I grow on a palm tree, and I am often stuffed with marzipan. Which dessert is missing?"', ans: H('fr-desserts'),
    data: { options: [{ id: 'figs', label: 'Figs (already on the table)' }, { id: 'dates', label: 'Dates: sweet, brown, from a palm tree' }, { id: 'coconut', label: 'A coconut: from a palm tree, but hairy and white inside' }, { id: 'truffles', label: 'Chocolate truffles: sweet and brown, but made in a kitchen' }] },
    hints: ['The missing one is not on the table yet.', 'It has to grow on a palm tree AND be sweet and brown.', 'Its name is also what you call the days on a calendar.'] },
  { id: 'fr-buche', type: 'maze', title: 'The bûche de Noël map', prompt: 'The frosting swirls on the cake are a map of Margot\'s street. Follow them to the fireplace where the hay was left.',
    data: { grid: ['S..#....', '.#.#.##.', '.#...#..', '.####.#.', '......#.', '#.##.##.', '..#...#G', '#...#...'], goalPic: SPR('lm_hay'), who: 'yoga' },
    hints: ['Frosting never crosses a wall of chocolate.', 'When the path splits, the long way round is sometimes the only way.', 'The fireplace is in the bottom right corner.'] },
  // Germany
  { id: 'de-advent', type: 'order', title: 'The giant Advent calendar', prompt: 'The rule is painted on top: "Open the door with the snowman. Then the door 3 more than it. Then the door with the boot. Then the door 6 more than the boot. Last, the very last door."', ans: H('de-advent'),
    data: { need: 5, cols: 6, items: Array.from({ length: 24 }, (_, i) => {
      const n = i + 1;
      const pic = n === 4 ? DECO('trinket_17_snowman') : n === 12 ? SPR('lm_boots') : n === 9 ? DECO('decor_07_candle') : n === 15 ? DECO('decor_11_star') : n === 16 ? DECO('trinket_08_stocking') : n === 20 ? DECO('trinket_10_gift_red') : undefined;
      return { id: String(n), label: String(n), pic };
    }) },
    hints: ['A stocking is not a boot, however hard it tries.', 'Count up from the snowman like climbing three stairs.', 'Advent ends on Christmas Eve.'] },
  { id: 'de-maze', type: 'maze', title: 'Follow the cocoa footprints', prompt: 'Herr Becker remembers the customer\'s footprints. Follow them through the market to where it took off.',
    data: { grid: ['S.#.....', '..#.##.#', '.##..#..', '....#..#', '.##.#.#.', '..#...#.', '#.####..', '.......G'], goalPic: DECO('trinket_19_cocoa'), who: 'yoga' },
    hints: ['Cocoa drips leave a trail. Walls of stalls do not.', 'Down first, then wind your way.', 'The takeoff spot is the far bottom corner.'] },
  // Iceland
  { id: 'is-lads', type: 'logic', title: 'Line up the Yule Lads', prompt: 'Five Yule Lads came to town on nights 7 to 11. Use their clues to find each Lad\'s night.', ans: H('is-lads'),
    data: {
      clues: ['Door-Slammer comes the night after Bowl-Licker, who is the 6th Lad.', 'Skyr-Gobbler comes the night right after Door-Slammer.', 'Doorway-Sniffer is the last of these five.', 'Window-Peeper comes the night before Doorway-Sniffer.'],
      items: [{ id: 'windowpeeper', label: 'Window-Peeper' }, { id: 'doorslammer', label: 'Door-Slammer' }, { id: 'sausageswiper', label: 'Sausage-Swiper' }, { id: 'doorwaysniffer', label: 'Doorway-Sniffer' }, { id: 'skyrgobbler', label: 'Skyr-Gobbler' }],
      slots: [{ id: 'n7', label: 'Night 7' }, { id: 'n8', label: 'Night 8' }, { id: 'n9', label: 'Night 9' }, { id: 'n10', label: 'Night 10' }, { id: 'n11', label: 'Night 11' }],
    },
    hints: ['The one who slams follows the one who licks bowls.', 'The last of the five sniffs at the doorway, and the peeper waits right before.', 'One Lad is left over for the middle night. He loves sausages.'] },
  { id: 'is-cast', type: 'choice', title: 'The perfect cast', prompt: 'You poured plaster into the print and let it freeze. Which outline matches the cast?', ans: H('is-cast'),
    data: { shapes: true, options: [{ id: 'dog', label: 'Dog paw' }, { id: 'cat', label: 'Cat paw' }, { id: 'boot', label: 'Boot sole' }, { id: 'hoof', label: 'Split hoof' }] },
    hints: ['Look at the shape, not the size.', 'This print is split down the middle like a heart.', 'Toes do not count. Halves do.'] },
  { id: 'is-books', type: 'order', title: 'The book flood lock', prompt: 'The bookshelf lock wants 4 books in order. The clues are on their spines.', ans: H('is-books'),
    data: { need: 4, clues: ['"The book about antlers goes first."', '"The cat book is last, because cats always get the last word."', '"The dog book sits right before the cat book."', '"Toes go between the reindeer and the dog."'], items: [
      { id: 'cat', label: 'Cat Naps', color: '#9aa3b5' }, { id: 'fish', label: 'Fish Tales', color: '#3a8ee6' }, { id: 'reindeer', label: 'Reindeer Games', color: '#a5743f' },
      { id: 'elf', label: 'Elf Help', color: '#2e9e4f' }, { id: 'dog', label: 'Dog Days', color: '#e8b04a' }, { id: 'toes', label: 'Toes in the Snow', color: '#f7f2e6' },
    ] },
    hints: ['Some books on the shelf are only there to fool you.', 'Antlers lead, whiskers end the line.', 'Reindeer, then toes, then the tail-wagger.'] },
  // Italy
  { id: 'it-presepe', type: 'spot2', title: 'The tiny street scene', prompt: 'This presepe street scene had 10 tiny figures. Overnight, 3 of them moved. Compare the sketch to the scene and tap the 3 that moved.',
    data: { a: 'Grand-mère\'s sketch', b: 'This morning', bg: '#c0703a', sky: '#ffe3c2', figures: [
      { id: 'shop', label: 'the bakery', pic: SPR('lm_shop'), x: 30, y: 60, w: 40 },
      { id: 'tree', label: 'a tree', pic: SPR('lm_tree'), x: 170, y: 58, w: 30 },
      { id: 'sheep1', label: 'a sheep', pic: SPR('sheep'), x: 60, y: 110, w: 22, ax: 130, ay: 112 },
      { id: 'sheep2', label: 'another sheep', pic: SPR('sheep'), x: 90, y: 112, w: 22 },
      { id: 'goat', label: 'a goat', pic: SPR('goat'), x: 150, y: 110, w: 22 },
      { id: 'baker', label: 'the baker', pic: SPR('becker'), x: 40, y: 104, w: 20, ax: 176, ay: 104 },
      { id: 'shepherd', label: 'the shepherd', pic: SPR('elf'), x: 110, y: 80, w: 20 },
      { id: 'lady', label: 'the lady with the basket', pic: SPR('rosa'), x: 140, y: 80, w: 20 },
      { id: 'lamp', label: 'a lamp', pic: SPR('lm_lantern'), x: 84, y: 44, w: 18 },
      { id: 'star', label: 'the star', pic: DECO('decor_11_star'), x: 100, y: 8, w: 22, ax: 40, ay: 10 },
    ] },
    hints: ['A sketch is drawn by hand, so look at where things are, not how they look.', 'One woolly friend wandered off to visit the goat.', 'Look up, and look at who left the bakery.'] },
  { id: 'it-befana', type: 'order', title: "La Befana's chimney route", prompt: 'La Befana has 6 houses to visit before sunrise. Follow her rules to pick the order.', ans: H('it-befana'),
    data: { need: 6, clues: [
      '"Begin where the smell of bread floats out the door."', '"Then the door the color of the Italian sky."', '"Then the house as red as the right stripe of my flag."',
      '"Then the roof with twice the chimneys."', '"Then the roof where a cat is napping."', '"End at the house with a tree of yellow fruit."',
    ], items: [
      { id: 'green', label: 'A green house', color: '#2e9e4f' }, { id: 'cat', label: 'A cat napping on the roof', pic: SPR('azalea') }, { id: 'bakery', label: 'The bakery', pic: SPR('lm_shop') },
      { id: 'lemon', label: 'A house with a lemon tree', color: '#ffe14a' }, { id: 'white', label: 'A white house', color: '#f7f2e6' }, { id: 'red', label: 'A red house', color: '#c8102e' },
      { id: 'twochim', label: 'A roof with 2 chimneys', color: '#8a4b1c' }, { id: 'blue', label: 'A blue door', color: '#5a9be6' },
    ] },
    hints: ['Italy\'s flag reads green, white, red. The right side is the warm one.', 'Twice the chimneys means two, not one.', 'Yellow fruit, sour and bright, grows on the last house.'] },
  { id: 'it-cats', type: 'code', title: "Holly's box", prompt: 'Holly\'s box has a lock with 4 colored spots: orange, black, gray and white. The ruin cats are sitting nearby. Tap every cat, and the lock counts each color for you. Then press Open the lock.', ans: H('it-cats'),
    data: { scene: 'cats', cats: { orange: 4, black: 2, gray: 5, white: 1 }, slots: 4, count: ['orange', 'black', 'gray', 'white'], labels: ['orange', 'black', 'gray', 'white'] },
    hints: ['Cats hide. Count the ones on top of the ruins too.', 'Tap each cat. It gets a gold ring once it is counted.', 'The gray cats are the biggest crowd.'] },
  // Ethiopia
  { id: 'et-calendar', type: 'choice', title: 'Room 1: the 13-month calendar', prompt: 'The Ethiopian year starts on Meskerem 1, which is September 11. Every month has 30 days, except the 13th month, Pagume, which has only 5 or 6. Genna is on January 7. What is January 7 in the Ethiopian calendar?', ans: H('et-calendar'),
    data: { boxes: ['1 Meskerem', '2 Tikimt', '3 Hidar', '4 Tahsas', '5 Tir', '6 Yekatit', '7 Megabit', '8 Miyazya', '9 Ginbot', '10 Sene', '11 Hamle', '12 Nehase', '13 Pagume'],
      options: [{ id: 'tir1', label: 'Tir 1' }, { id: 'tahsas29', label: 'Tahsas 29' }, { id: 'hidar29', label: 'Hidar 29' }, { id: 'tahsas7', label: 'Tahsas 7' }] },
    hints: ['Start on September 11 and walk forward one month at a time, 30 days per step.', 'October 11 starts the second month. Keep going until early January.', 'Four steps of 30 days land on January 9, the first day of Tir. Back up 2 days.'] },
  { id: 'et-coffee', type: 'order', title: 'Room 2: the coffee ceremony', prompt: 'Abebe shows the coffee ceremony. Do every step in the right order, or the goats start dancing and you start over. The three pours are called abol, tona and baraka, from first to last.', ans: H('et-coffee'),
    data: { need: 7, items: [
      { id: 'grind', label: 'Grind the beans', color: '#6e3b16' }, { id: 'abol', label: 'Pour 1: abol', color: '#2a0f0f' }, { id: 'ice', label: 'Add ice cubes', color: '#cfe6ff' },
      { id: 'wash', label: 'Wash the green beans', color: '#5aa35a' }, { id: 'baraka', label: 'Pour 3: baraka', color: '#c8a56a' }, { id: 'boil', label: 'Boil in the clay pot', color: '#a5743f' },
      { id: 'roast', label: 'Roast the beans', color: '#8a4b1c' }, { id: 'tona', label: 'Pour 2: tona', color: '#7a5a3a' },
    ] },
    hints: ['You cannot grind what has not been roasted, or roast what has not been washed.', 'Ice has no place by a warm clay pot.', 'Abol is first, baraka is the blessing at the end.'] },
  { id: 'et-flag', type: 'choice', title: 'Room 3: the flag lock', prompt: 'The last door asks: "How many stripes are on my flag, and how many points are on my star?" Look at the flag, then pick the answer.', ans: H('et-flag'), data: { flag: 'et', options: [{ id: 'c35', label: '3 stripes, 5 points' }, { id: 'c36', label: '3 stripes, 6 points' }, { id: 'c25', label: '2 stripes, 5 points' }, { id: 'c45', label: '4 stripes, 5 points' }] },
    hints: ['Stripes lie down like layers of a cake.', 'The star in the blue circle is a common kind of star.', 'Green, yellow, red, then count the star\'s arms.'] },
  // Philippines
  { id: 'ph-parol', type: 'order', title: 'Rebuild the parol', prompt: 'The parol\'s points are marked with the places the flier was seen. The lantern only fits together if the points go in time order, earliest first. Use the times in your Clue Notebook.', ans: H('ph-parol'),
    data: { need: 7, items: ['et', 'is', 'ca', 'it', 'mx', 'de', 'fr'].map((c) => ({ id: c, label: COUNTRIES[c].name, pic: FLAG(c) })) },
    hints: ['Every country clue in your notebook has a time hidden in it.', 'The trail started where the maple grows.', 'The cats came two minutes after the hoof print.'] },
  { id: 'ph-simbang', type: 'lights', title: 'Simbang Gabi lanterns', prompt: 'Light all 9 lanterns for the 9 dawn services. Tapping a lantern flips it and its neighbors above, below, left and right.', data: { n: 3 },
    hints: ['Every tap changes a little plus sign of lanterns.', 'Corners are quiet: they touch only two friends.', 'Try the four corners and the middle.'] },
  { id: 'ph-lemon', type: 'logic', title: "Holly's secret ink", prompt: 'Holly hid two secret words under two of the four star lanterns. Use the clues to find where each word is hiding.', ans: H('ph-lemon'),
    data: {
      clues: ['The lanterns hang in a row: red, blue, gold, green.', 'Neither word is under the red lantern.', 'PATROL is right next to the red lantern.', 'LOG is at one end of the row.'],
      items: [{ id: 'patrol', label: 'PATROL' }, { id: 'log', label: 'LOG' }],
      slots: [{ id: 'red', label: 'Red lantern' }, { id: 'blue', label: 'Blue lantern' }, { id: 'gold', label: 'Gold lantern' }, { id: 'green', label: 'Green lantern' }],
    },
    hints: ['Cross off the red lantern first.', 'Only one lantern is right next to the red one.', 'PATROL hides under blue. LOG hides at the far end.'] },
  // Japan
  { id: 'jp-lights', type: 'lights', title: 'The light display', prompt: 'Mr. Sato\'s light display has 16 bulbs. Turn them all on. Each tap flips a bulb and its neighbors above, below, left and right.', data: { n: 4 },
    hints: ['The top row decides the rest. Light it, then chase the dark ones down.', 'If a bulb is dark, tap the one right below it.', 'When the bottom row is stuck, start over with a different top row tap.'] },
  { id: 'jp-cake', type: 'order', title: 'Stack the shortcake', prompt: 'Stack the cake from the bottom up. Mr. Sato\'s rules: "The thick sponge holds everything up. Plain cream sits right on the thick sponge. Strawberries sit on plain cream, never pink. The thin sponge is right above the strawberries. Pink cream is right below the strawberry crown. The crown goes on top."', ans: H('jp-cake'),
    data: { need: 6, items: [
      { id: 'pink', label: 'Pink cream', color: '#ffb3c6' }, { id: 'crown', label: 'Strawberry crown', color: '#c8102e' }, { id: 'thin', label: 'Thin sponge', color: '#f2d38a' },
      { id: 'choc', label: 'Chocolate drizzle', color: '#5a3d2b' }, { id: 'thick', label: 'Thick sponge', color: '#e8c06a' }, { id: 'straw', label: 'Sliced strawberries', color: '#ff5a5a' }, { id: 'plain', label: 'Plain cream', color: '#fff8ec' },
    ] },
    hints: ['Build a house from the ground, not the roof.', 'Some layers are not in this cake at all.', 'Thick, plain, then the fruit.'] },
  { id: 'jp-sock', type: 'choice', title: 'The sock size chart', prompt: 'The sock is 4 inches across, has a round split toe, and candy-cane stripes. Mrs. Claus\'s sizing chart, from the Detective Kit: Elf socks have a pointy toe. Big reindeer socks are 6 inches and plain red. Small reindeer socks are 4 inches with candy-cane stripes. Gingerbread socks are 1 inch with icing dots. Whose sock is it?', ans: H('jp-sock'),
    data: { options: [{ id: 'elf', label: 'An elf' }, { id: 'bigreindeer', label: 'A big reindeer' }, { id: 'smallreindeer', label: 'A small reindeer' }, { id: 'gingerbread', label: 'A gingerbread man' }, { id: 'snowman', label: 'A snowman' }] },
    hints: ['A snowman has no feet to fit in a sock.', 'A split toe means hooves.', 'Measure, then match the stripes.'] },
  // Australia
  { id: 'au-cross', type: 'choice', title: 'The Southern Cross', prompt: 'The star map has 3 dials. "Dial 1: the stars in the Southern Cross. Dial 2: the points on the big star under the Union Jack. Dial 3: all the stars on Australia\'s flag." Look at the flag, then pick the answer.', ans: H('au-cross'), data: { flag: 'au', options: [{ id: 'c576', label: '5, then 7, then 6' }, { id: 'c475', label: '4, then 7, then 5' }, { id: 'c556', label: '5, then 5, then 6' }, { id: 'c577', label: '5, then 7, then 7' }] },
    hints: ['Five lights sail the southern sky, but one is shy.', 'The big star has more points than a starfish has arms.', 'Look at the flag, not the sky. Count every star, big and small.'] },
  { id: 'au-carol', type: 'tiles', title: 'The beach carol', prompt: 'The tide washed 4 words out of the carol. Tap the words to put them back in order. Listen for the rhymes.', ans: H('au-carol'),
    data: { lines: ['The sun is so ____ this Christmas ____,', 'We sing on the ____ with a ukulele ____.'], tiles: ['SAND', 'BOOTS', 'BRIGHT', 'COLD', 'BAND', 'NIGHT', 'SNOW'] },
    hints: ['Christmas here is warm, so leave the cold words in the sea.', 'The first two words rhyme with "light."', 'The last two rhyme with "hand."'] },
  { id: 'au-gate', type: 'notebook', title: 'The notebook gate', prompt: 'The gate asks 3 questions. Answer each one with a clue card from your notebook.',
    data: { questions: [{ q: 'What kind of feet does the boot taker have?', ans: H('au-gate#0') }, { q: 'What can it do without a sleigh or a broom?', ans: H('au-gate#1') }, { q: 'Where does it live?', ans: H('au-gate#2') }] },
    hints: ['Feet were found on an Icelandic roof.', 'A kind witch on a broom saw it fly.', 'Margot found something by her fireplace that comes from a barn.'] },
  // Finale
  { id: 'fin-nose', type: 'choice', title: "Yoga's nose", prompt: 'Yoga sniffs 8 stall doors. Which one smells like Santa\'s missing boots? Think about the polish, the hay, and the cold.', ans: H('fin-nose'),
    data: { options: [
      { id: 's1', label: 'Stall 1: carrots and peppermint candy' }, { id: 's2', label: 'Stall 2: hay and pine needles' }, { id: 's3', label: 'Stall 3: peppermint boot polish and carrots' }, { id: 's4', label: 'Stall 4: hay and cocoa' },
      { id: 's5', label: 'Stall 5: glitter and party crackers' }, { id: 's6', label: 'Stall 6: hay, peppermint boot polish and cough drops' }, { id: 's7', label: 'Stall 7: hay and cinnamon' }, { id: 's8', label: 'Stall 8: fancy hoof shine and hay' },
    ] },
    hints: ['Three smells, one door. Two smells are not enough.', 'Santa\'s polish has a minty smell. The daily challenge on December 17 says so.', 'Someone with a cold keeps cough drops nearby.'] },
  { id: 'fin-brain', type: 'choice', title: "Azalea's brain", prompt: 'Put the times in order. When did the boot taker leave the North Pole, and when did it come back?', ans: H('fin-brain'),
    data: { options: [{ id: 'left920', label: 'Left at 9:20, back at 10:45' }, { id: 'left830', label: 'Left at 8:30, back at 11:00' }, { id: 'left910', label: 'Left at 9:10, back at 11:28' }, { id: 'left900', label: 'Left at 9:00, back at 9:15' }] },
    hints: ['A stopped clock never lies about one moment.', 'A red blip on Santa\'s radar knows when it came home.', 'The closet clock and the radar from Christmas Eve.'] },
  { id: 'fin-notebook', type: 'notebook', title: 'Your notebook', prompt: 'Prove the boot taker is a reindeer who was sick and is sorry. Pick one clue card for each.',
    data: { questions: [{ q: 'Proof it has reindeer feet or reindeer teeth:', ans: H('fin-notebook#0') }, { q: 'Proof it was sick:', ans: H('fin-notebook#1') }, { q: 'Proof it is sorry:', ans: H('fin-notebook#2') }] },
    hints: ['Hooves, bites and sizes all count for the first lock.', 'Sneezes count as sick.', 'A letter and a beach both heard the word sorry.'] },
  // ------------------------------------------------ dailies
  { id: 'd1208', type: 'choice', title: 'The Snore-o-Meter', prompt: "Yoga's snore recorder printed a strip. It shows a Z for every half hour Yoga was snoring: 8:00 quiet, 8:30 Z, 9:00 Z, 9:30 Z, 10:00 Z, 10:30 Z, 11:00 Z, 11:30 quiet. When was Yoga asleep in the sock pile?", ans: H('d1208'),
    data: { options: [{ id: 'a800', label: '8:00 to 11:30', pic: SPR('yoga') }, { id: 'a830', label: '8:30 to 11:00', pic: SPR('yoga') }, { id: 'a900', label: '9:00 to 9:15', pic: SPR('yoga') }, { id: 'a1000', label: '10:00 to 11:00', pic: SPR('yoga') }] },
    hints: ['Quiet means awake. Z means snoring.', 'Find the first Z and the last Z.', 'The first Z is at 8:30.'] },
  { id: 'd1209', type: 'choice', title: 'The crumb test', prompt: 'Under the magnifying glass, the crumbs are pale yellow, with sparkly sugar on top, and a little hard, like they are 3 days old. Which cookie are they from?', ans: H('d1209'),
    data: { options: [{ id: 'ginger', label: 'Fresh gingerbread: brown and spicy', pic: DECO('trinket_13_gingerbread') }, { id: 'sugar', label: "Santa's snack plate: sugar cookies from 3 days ago", pic: DECO('trinket_18_star_cookie') }, { id: 'choc', label: 'Chocolate chip: brown with dark spots' }, { id: 'short', label: 'Shortbread: pale and fresh, no sugar on top' }] },
    hints: ['Gingerbread wears brown, not pale yellow.', 'Sparkles and staleness both matter.', 'Santa\'s plate has been sitting out for days.'] },
  { id: 'd1210', type: 'clock', title: 'The stopped clock', prompt: 'The closet clock\'s hands fell off when it was bumped. The scratches show where they were: the minute hand pointed at the 2, and the hour hand was just past the 9. Put the hands back.', ans: H('d1210'), data: { start: [12, 0] },
    hints: ['The long hand counts by fives as it walks around.', 'Pointing at the 2 means two steps of five.', 'Nine o\'clock, plus a little bit.'] },
  { id: 'd1211', type: 'choice', title: 'The puddle test', prompt: 'Azalea tested the puddle with 3 drops. Blue drop: turns pink if it is snowman snow (snowman snow has coal dust in it). It stayed blue. Green drop: turns brown if there is hay in it. It turned brown. Yellow drop: fizzes if it is salty sea water. No fizz. What is the puddle?', ans: H('d1211'),
    data: { options: [{ id: 'snowman', label: 'Melted snowman' }, { id: 'frosthay', label: 'Melted frost with hay in it' }, { id: 'cocoa', label: 'Spilled cocoa' }, { id: 'sea', label: 'Sea water' }] },
    hints: ['A test that does nothing still tells you something.', 'Brown means hay. Blue means no coal dust.', 'Frost melts from cold feet.'] },
  { id: 'd1212', type: 'order', title: 'The icing order', prompt: "Mrs. Claus's order slips blew off her counter. Put them back in time order.", ans: H('d1212'),
    data: { need: 4, items: [
      { id: 'dry', label: 'Buttons drying. Note: 20 minutes after piping started.' }, { id: 'out', label: 'Signed out with shiny new buttons. 9:30.' },
      { id: 'in', label: 'Gingerbread Man signed in for icing buttons. The kitchen clock says 9:00.' }, { id: 'pipe', label: 'Piping the buttons on. Note: 5 minutes after signing in.' },
    ] },
    hints: ['Every story starts with walking in the door.', 'Icing has to go on before it can dry.', 'The last slip says goodbye.'] },
  { id: 'd1213', type: 'order', title: "The ball's song list", prompt: 'Put the 6 songs in the order they played at the ball.', ans: H('d1213'),
    data: { need: 6, clues: ['Jingle Bells always opens the ball.', 'The Candy Cane Conga came right after Jingle Bells.', 'Silent Night, the slow one, came right after the conga.', 'We Wish You a Merry Christmas always ends the ball.', 'Up on the Housetop played before Deck the Halls.'], items: [
      { id: 'deck', label: 'Deck the Halls' }, { id: 'slow', label: 'Silent Night' }, { id: 'wish', label: 'We Wish You a Merry Christmas' }, { id: 'jingle', label: 'Jingle Bells' }, { id: 'house', label: 'Up on the Housetop' }, { id: 'conga', label: 'The Candy Cane Conga' },
    ] },
    hints: ['The first and last songs are given away.', 'Conga, then calm.', 'The housetop comes before the halls.'] },
  { id: 'd1214', type: 'jigsaw', title: 'The gift tag', prompt: 'A torn gift tag in pieces. Put it back together, then read it.', data: { img: '/heist/scenes/tag.png' },
    hints: ['Corners have two straight edges.', 'The words read left to right, like a book.', 'The red ribbon goes on the right side.'] },
  { id: 'd1215', type: 'logic', title: 'The sign-out sheet', prompt: "The Head Elf's clipboard is smudged. Four people passed the closet hallway. Use his rules to fill in the times.", ans: H('d1215'),
    data: {
      clues: ['The Head Elf passed exactly 15 minutes after Gracie.', 'Holly passed after the Head Elf, but before Mrs. Claus.', 'Mrs. Claus was last, carrying cookies.'],
      items: [{ id: 'holly', label: 'Holly' }, { id: 'gracie', label: 'Gracie' }, { id: 'mrsclaus', label: 'Mrs. Claus' }, { id: 'chief', label: 'The Head Elf' }],
      slots: [{ id: 't845', label: '8:45' }, { id: 't900', label: '9:00' }, { id: 't920', label: '9:20' }, { id: 't940', label: '9:40' }],
    },
    hints: ['Only two of these times are exactly 15 minutes apart.', 'The cookie carrier comes last.', 'Gracie went first.'] },
  { id: 'd1216', type: 'order', title: 'The guard log', prompt: 'Sergeant Walnut\'s log page is scrambled. "My pen was running out all night, sir! Each signature is lighter than the one before." Put the signatures in order, first to last.', ans: H('d1216'),
    data: { need: 4, items: [{ id: 's930', label: 'Light gray ink', color: '#8a8a8a' }, { id: 's900', label: 'Very dark ink', color: '#151515' }, { id: 's945', label: 'Very light ink', color: '#cfcfcf' }, { id: 's915', label: 'Dark gray ink', color: '#4a4a4a' }] },
    hints: ['A new pen writes its darkest first.', 'Fading is a clock you can see.', 'Dark to light, 9:00 to 9:45.'] },
  { id: 'd1217', type: 'choice', title: 'The boot polish', prompt: 'The smear in the closet is black, smells like peppermint, and has gold sparkles. Which polish matches?', ans: H('d1217'),
    data: { options: [{ id: 'walnut', label: "Walnut's boot paint: black, smells like paint, no sparkles" }, { id: 'santa', label: "Santa's own polish: black, peppermint, gold sparkles" }, { id: 'elf', label: 'Elf shoe polish: green and shiny' }] },
    hints: ['Match every part: color, smell and sparkle.', 'Walnut\'s boots are painted on.', 'The boots were Santa\'s. So was the polish.'] },
  { id: 'd1218', type: 'tiles', title: "The Grinch's torn note", prompt: 'Six torn strips from a note in the Grinch\'s trash can. Put them in the order that makes sense.', ans: H('d1218'),
    data: { tiles: ['warm socks.', 'Boots? Bah!', "I'm going to the ball.", 'Who needs them?', "P.S. Don't tell anyone", "I'd rather have"] },
    hints: ['A grumpy note starts with a grumpy "Bah!"', 'A P.S. always comes at the end.', 'What would he rather have than boots?'] },
  { id: 'd1219', type: 'spot2', title: 'The ball photo', prompt: 'Two photos from the ball, taken at 9:08 and 9:10. Find the 3 differences.',
    data: { a: '9:08', b: '9:10', bg: '#6b3b7a', sky: '#2c1f5a', figures: [
      { id: 'clock', label: 'The clock on the wall', text: '9:08', atext: '9:10', x: 168, y: 18 },
      { id: 'chilly', label: 'Chilly is now leading the conga line, carrot nose and all', pic: SPR('snowman'), x: 70, y: 86, w: 28, ax: 20, ay: 86 },
      { id: 'elf1', label: 'an elf', pic: SPR('elf'), x: 40, y: 94, w: 20 },
      { id: 'ginger', label: 'the Gingerbread Man, not at the ball (he was in the kitchen)', pic: SPR('mrsclaus'), x: 104, y: 94, w: 20 },
      { id: 'margot', label: 'a dancer', pic: SPR('margot'), x: 132, y: 94, w: 20 },
      { id: 'beard', label: 'A dancer in a fake beard with green fingers', pic: SPR('grinch'), x: 176, y: 96, w: 22, only: 'after' },
      { id: 'lamp', label: 'a lamp', pic: SPR('lm_lantern'), x: 20, y: 20, w: 16 },
    ] },
    hints: ['Time moves, and so do dancers.', 'Who is at the front of the line now?', 'Someone new sneaked into the corner.'] },
  { id: 'd1220', type: 'sliding', title: 'The costume closet', prompt: 'The costume closet\'s boxes are all mixed up. Slide them into order, 1 to 8, to reach the top shelf.', data: { start: [4, 1, 3, 7, 2, 6, 0, 5, 8] },
    hints: ['Only a box next to the empty space can move.', 'Fix the top row first, then leave it alone.', 'Then the left side, then the last few spin into place.'] },
  { id: 'd1221', type: 'choice', title: 'The carrot', prompt: 'The carrot has flat, wide bite marks on the bottom only. There are no marks on top. Which tooth chart matches?', ans: H('d1221'),
    data: { options: [{ id: 'dog', label: 'Dog: pointy teeth, top and bottom' }, { id: 'cat', label: 'Cat: tiny pointy teeth, top and bottom' }, { id: 'elf', label: 'Elf: small square teeth, top and bottom' }, { id: 'reindeer', label: 'Reindeer: flat bottom front teeth, NO top front teeth' }, { id: 'snowman', label: 'Snowman: coal buttons, no teeth at all' }] },
    hints: ['A bite with no top marks means no top teeth.', 'Some animals have a hard pad up top instead of teeth.', 'Animals that chew hay all day.'] },
  { id: 'd1222', type: 'order', title: 'The photo booth', prompt: 'Four photos of Dasher in the booth, with a cup of iced cocoa beside him. Put them in order, first to last. The ice melts as time goes by.', ans: H('d1222'),
    data: { need: 4, items: [{ id: 'sliver', label: 'A thin sliver of ice in the cup' }, { id: 'full', label: 'A whole ice cube in the cup' }, { id: 'water', label: 'No ice left, only water' }, { id: 'half', label: 'Half an ice cube' }] },
    hints: ['Ice only gets smaller.', 'The first photo has the most ice.', 'Whole, half, sliver, gone.'] },
  { id: 'd1223', type: 'logic', title: "Mrs. Claus's knitting list", prompt: 'Mrs. Claus knitted 4 pairs of socks, but the name tags fell off. Match each pair to its owner.', ans: H('d1223'),
    data: {
      clues: ['Only reindeer get hoof-shaped socks.', "Dasher's hooves are the biggest at the North Pole.", 'Gracie loves green, with jingle bells.', "Sergeant Walnut's socks must fit inside his black boots."],
      items: [{ id: 'cane', label: 'Small hoof socks with candy-cane stripes', pic: DECO('trinket_09_striped_stocking') }, { id: 'bigred', label: 'Big plain red hoof socks', pic: DECO('trinket_08_stocking') }, { id: 'green', label: 'Green socks with jingle bells', pic: DECO('decor_09_bell') }, { id: 'wool', label: 'Black wool socks', pic: DECO('trinket_12_gift_blue') }],
      slots: [{ id: 'rudolph', label: 'Rudolph', pic: SPR('rudolph') }, { id: 'dasher', label: 'Dasher', pic: SPR('dasher') }, { id: 'gracie', label: 'Gracie Grinch', pic: SPR('gracie') }, { id: 'walnut', label: 'Sergeant Walnut', pic: SPR('walnut') }],
    },
    hints: ['Two pairs are hoof socks, so they go to the two reindeer.', 'The big hoof socks go to the reindeer with the biggest hooves.', 'The small candy-cane socks belong to Rudolph.'] },
  { id: 'd1224', type: 'coords', title: "Santa's radar", prompt: "It's Christmas Eve! Santa's radar caught a red blip. Plot its blips in order. Then tap where the trail goes next.", ans: H('d1224'),
    data: { size: 6, points: [[1, 1], [3, 2], [5, 4], [3, 5], [1, 4]], then: 'next' },
    hints: ['Across first, then up, like walking into a house and climbing the stairs.', 'The trail makes a loop.', 'It goes home to where it started.'] },
  { id: 'd1226', type: 'choice', title: 'The dance contest', prompt: 'One judge\'s card got snow on it. The rule: Dasher won by exactly 2 points. Which score card is Dasher\'s total?', ans: H('d1226'),
    data: { options: [{ id: 's23', label: '23 points' }, { id: 's24', label: '24 points' }, { id: 's25', label: '25 points' }, { id: 's27', label: '27 points' }], table: [['Dancer', 'Judge 1', 'Judge 2', 'Judge 3', 'Total'], ['Dasher', '9', '8', '?', '?'], ['Vixen', '8', '6', '9', '23'], ['The Gingerbread Man', '7', '7', '7', '21']] },
    hints: ['Find the second-best total first.', 'The winner beat that by two.', 'Vixen has 23.'] },
  { id: 'd1227', type: 'choice', title: 'The stable door sign', prompt: 'The sign on Rudolph\'s stall says "Asleep since 8:00. Achoo." Its S is backward, and every O has a little round nose drawn on it. Which note has the same handwriting?', ans: H('d1227'),
    data: { options: [{ id: 'gracie', label: "Gracie's gift tag: curly, with hearts" }, { id: 'grinch', label: "The Grinch's note: spiky and grumpy" }, { id: 'canada', label: 'The sorry letter from Canada: backward S, every O with a little nose' }, { id: 'holly', label: "Holly's note: tiny, neat print" }] },
    hints: ['Handwriting is a fingerprint made of ink.', 'Look for the little noses.', 'The letter that said SORRY.'] },
  { id: 'd1228', type: 'logic', title: "The vet's list", prompt: 'The North Pole vet saw 4 patients, but the notes got mixed up. Match each note to its patient.', ans: H('d1228'),
    data: {
      clues: ['The patient who started melting is made of snow.', "The nutcracker's jaw squeaks when he cracks nuts.", 'The cookie ate way too much candy.', 'The last patient sneezed ACHOO all day.'],
      items: [{ id: 'cold', label: 'A cold: rest, cocoa, and keep those hooves WARM' }, { id: 'melt', label: 'A little melting: stay in the freezer' }, { id: 'sugar', label: 'Too much sugar: no more candy today' }, { id: 'squeak', label: 'A squeaky jaw: one drop of oil' }],
      slots: [{ id: 'rudolph', label: 'Rudolph', pic: SPR('rudolph') }, { id: 'chilly', label: 'Chilly', pic: SPR('snowman') }, { id: 'gingerbread', label: 'Gingerbread Man', pic: SPR('gingerbread') }, { id: 'walnut', label: 'Sergeant Walnut', pic: SPR('walnut') }],
    },
    hints: ['Snow melts. Cookies love candy.', 'A nutcracker needs oil, not cocoa.', 'The one with the cold sneezed ACHOO, just like the Canada letter.'] },
  { id: 'd1229', type: 'logic', title: "Chilly's sneezes", prompt: 'Four sneezes were recorded at the ball. Match each sneeze to its sneezer.', ans: H('d1229'),
    data: {
      clues: ['Chilly always uses a snow word.', 'The Grinch says "Hmph" after everything.', 'The Gingerbread Man sneezes crumbs.', "Rudolph's nose blinks when he sneezes."],
      items: [{ id: 's1', label: 'Sneeze 1: "Snow-bless me!" and a puff of snowflakes' }, { id: 's2', label: 'Sneeze 2: "Bah-CHOO! Hmph."' }, { id: 's3', label: 'Sneeze 3: "Ah-ah-ACHOO!" and a red blink' }, { id: 's4', label: 'Sneeze 4: "Crumb-choo!" and a crumb flies out' }],
      slots: [{ id: 'chilly', label: 'Chilly', pic: SPR('snowman') }, { id: 'grinch', label: 'The Grinch', pic: SPR('grinch') }, { id: 'rudolph', label: 'Rudolph', pic: SPR('rudolph') }, { id: 'gingerbread', label: 'Gingerbread Man', pic: SPR('gingerbread') }],
    },
    hints: ['Listen to the words, then watch for what flies out.', 'A blink is a light, not a sound.', 'Which sneeze says ACHOO, like the Canada letter?'] },
  { id: 'd1230', type: 'logic', title: "Holly's patrol sheet", prompt: 'Where was Holly every 10 minutes from 9:00 to 9:30? Use her patrol rules and the sign-out sheet.', ans: H('d1230'),
    data: {
      clues: ['She always starts at the workshop door.', 'She checks the toy room right after the workshop door.', 'The paint room is her last stop.', 'The sign-out sheet saw her in the closet hallway.'],
      items: [{ id: 'hall', label: 'Closet hallway' }, { id: 'paint', label: 'Paint room' }, { id: 'door', label: 'Workshop door' }, { id: 'toy', label: 'Toy room' }],
      slots: [{ id: 't900', label: '9:00' }, { id: 't910', label: '9:10' }, { id: 't920', label: '9:20' }, { id: 't930', label: '9:30' }],
    },
    hints: ['Start at the door. Every patrol does.', 'The hallway time is already written in your notebook.', 'Workshop door, toy room, hallway, paint room.'] },
  { id: 'd1231', type: 'choice', title: 'The countdown', prompt: "It's New Year's Eve! The countdown lock asks: \"How many minutes was the boot taker gone?\" Look at the two clocks and the time ruler, then pick the answer.", ans: H('d1231'),
    data: { clocks: [['9:10', 'The closet clock stopped'], ['11:28', 'The radar blip came home']], options: [{ id: 'm118', label: '118 minutes' }, { id: 'm128', label: '128 minutes' }, { id: 'm138', label: '138 minutes' }, { id: 'm218', label: '218 minutes' }] },
    hints: ['The yellow part of the ruler is the time the boot taker was gone.', 'From 9:10 to 11:10 is two whole hours.', 'Two hours is 120 minutes. Then add the rest.'] },
  { id: 'd0101', type: 'choice', title: 'The hoof chart', prompt: 'The Iceland hoof print is 4 inches across. The reindeer size chart says: small reindeer, about 4 inches. Big reindeer, about 6 inches. Dasher wears size large. What size reindeer made the print?', ans: H('d0101'),
    data: { options: [{ id: 'small', label: 'A small reindeer' }, { id: 'big', label: 'A big reindeer' }, { id: 'none', label: 'Not a reindeer at all' }] },
    hints: ['Measure, then match.', 'Large and 6 inches go together.', 'Four inches is the smaller size.'] },
  { id: 'd0102', type: 'nonogram', title: "Gracie's thank-you", prompt: 'Gracie sent a picture puzzle. Fill in squares so each row and column matches its numbers.', data: { rows: [[1, 1], [5], [5], [3], [1]], cols: [[2], [4], [4], [4], [2]], name: 'a heart' },
    hints: ['A 5 in a row of 5 fills the whole row.', 'The bottom row has only one square, right in the middle.', 'The top row has two bumps, like the top of a heart.'] },
  { id: 'd0103', type: 'recap', title: 'The Suspect Board review', prompt: 'Before you accuse anyone, check your board. Which clue clears each suspect?', ans: H('d0103'),
    data: { questions: [
      { q: 'Which clue clears the Gingerbread Man?', options: [{ id: 'carrot', label: 'The carrot' }, { id: 'icing', label: "Mrs. Claus's icing slips" }, { id: 'patrol', label: "Holly's patrol sheet" }] },
      { q: 'Which clue clears Chilly?', options: [{ id: 'tag', label: "Gracie's gift tag" }, { id: 'guardlog2', label: "Walnut's guard log" }, { id: 'ballphoto', label: 'The ball photo at 9:10' }] },
      { q: 'Which clue clears Sergeant Walnut?', options: [{ id: 'guardlog', label: 'His guard log' }, { id: 'songs', label: 'The song list' }, { id: 'crumbs', label: 'The crumb test' }] },
      { q: 'Which clue clears Gracie?', options: [{ id: 'polish', label: 'The boot polish' }, { id: 'signout', label: 'The sign-out sheet' }, { id: 'radar', label: "Santa's radar" }] },
      { q: 'Which clue clears Dasher?', options: [{ id: 'dance', label: 'The dance contest, 10:00 to 11:00' }, { id: 'carrotbite', label: 'The carrot bite marks' }, { id: 'knit', label: 'The knitting list' }] },
    ] },
    hints: ['A clue clears someone when it puts them somewhere else at the right time.', 'Where was each suspect at 9:10?', 'Kitchen, conga, door, hallway, dance floor.'] },
];
export const PUZZLES: Record<string, PuzzleDef> = Object.fromEntries(PZ.map((p) => [p.id, p]));

// ---------------------------------------------------------------- dailies (Yoga's Case Diary), Dec 8 to Jan 4: one clue a day
const D = (date: string, title: string, story: string[], puzzle: string | undefined, clue: string | undefined, helper: Daily['helper']): Daily =>
  ({ date, title, story: story.map((t) => N(t)), puzzle, clue, helper });
export const DAILIES: Daily[] = [
  D('2026-12-08', 'The Snore-o-Meter', ['Yoga wears a snore recorder to bed. It printed a long strip last night.'], 'd1208', 'c-snore', 'hints2'),
  D('2026-12-09', 'The crumb test', ['Azalea put the closet crumbs under the magnifying glass.'], 'd1209', 'c-crumbtest', 'fog'),
  D('2026-12-10', 'The stopped clock', ['The closet clock lost its hands when it was bumped. Azalea wants them back where they were.'], 'd1210', 'c-clockscratch', 'freeze'),
  D('2026-12-11', 'The puddle test', ['Azalea brought her test drops to check the puddle.'], 'd1211', 'c-puddletest', 'hints2'),
  D('2026-12-12', 'The icing order', ["Mrs. Claus's order slips blew all over the kitchen."], 'd1212', 'c-icing', 'fog'),
  D('2026-12-13', "The ball's song list", ['The band lost its song list. Which songs played, and when?'], 'd1213', 'c-songs', 'freeze'),
  D('2026-12-14', 'The gift tag', ['Yoga found a torn gift tag under the sock pile. He did not eat it. Mostly.'], 'd1214', 'c-tag', 'hints2'),
  D('2026-12-15', 'The sign-out sheet', ["The Head Elf spilled cocoa on his clipboard. He is very upset about it."], 'd1215', 'c-signout', 'fog'),
  D('2026-12-16', 'The guard log', ["Sergeant Walnut dropped his guard log, and the pages flew everywhere."], 'd1216', 'c-guardlog', 'freeze'),
  D('2026-12-17', 'The boot polish', ['Azalea has 3 polish samples to test against the smear.'], 'd1217', 'c-polishtest', 'hints2'),
  D('2026-12-18', "The Grinch's torn note", ["Yoga found a torn note in the Grinch's trash can. He was only sniffing. Honest."], 'd1218', 'c-grinchnote', 'fog'),
  D('2026-12-19', 'The ball photo', ['The ball photographer sent over two pictures.'], 'd1219', 'c-ballphoto', 'freeze'),
  D('2026-12-20', 'The costume closet', ['Something is on the top shelf of the costume closet. The boxes are in the way.'], 'd1220', 'c-beard', 'hints2'),
  D('2026-12-21', 'The carrot', ['Azalea checked the carrot\'s bite marks against 5 tooth charts.'], 'd1221', 'c-carrotbite', 'fog'),
  D('2026-12-22', 'The photo booth', ["Dasher's photo strip from the booth came back. He looks fabulous in all of them."], 'd1222', 'c-booth', 'freeze'),
  D('2026-12-23', "Mrs. Claus's knitting list", ['Mrs. Claus knits for everyone. The name tags fell off her sock pile!'], 'd1223', 'c-knit', 'hints2'),
  D('2026-12-24', "Santa's radar", ["It's Christmas Eve! Santa's radar shows something odd from the night of the ball."], 'd1224', 'c-radar', 'fog'),
  { date: '2026-12-25', title: 'Merry Christmas!', story: [N('Merry Christmas! Even detectives take a day off.'), N('Yoga\'s diary: "Ate a whole pie. No clues. Best day."')], free: true },
  D('2026-12-26', 'The dance contest', ['The dance contest judges lost a score card in the snow.'], 'd1226', 'c-dance', 'freeze'),
  D('2026-12-27', 'The stable door sign', ['Azalea compared the handwriting on 4 notes, letter by letter.'], 'd1227', 'c-sign', 'hints2'),
  D('2026-12-28', "The vet's list", ["The North Pole vet's notes got all mixed up."], 'd1228', 'c-vet', 'fog'),
  D('2026-12-29', "Chilly's sneezes", ['The ball\'s sound recorder caught 4 sneezes.'], 'd1229', 'c-sneeze', 'freeze'),
  D('2026-12-30', "Holly's patrol sheet", ['Holly left her patrol sheet at the Agency. On purpose, maybe?'], 'd1230', 'c-patrol', 'hints2'),
  D('2026-12-31', 'The countdown', ["It's New Year's Eve, and the whole North Pole is counting down."], 'd1231', 'c-loop', 'fog'),
  D('2027-01-01', 'The hoof chart', ['Happy New Year! Azalea measured the hoof print against the reindeer size chart.'], 'd0101', 'c-hoofsize', 'freeze'),
  D('2027-01-02', "Gracie's thank-you", ['Gracie sent the detectives a thank-you puzzle.'], 'd0102', 'c-gracie', 'hints2'),
  D('2027-01-03', 'The Suspect Board review', ['Tomorrow is Accusation Day. Time to check the board.'], 'd0103', undefined, 'fog'),
  { date: '2027-01-04', title: 'Accusation Day', story: [N("It's the last day! Send your accusation: one suspect, 3 clue cards, and your own explanation.")], accuse: true },
];
export const dailyFor = (date: string) => DAILIES.find((d) => d.date === date);
export const PLAYABLE_DAILIES = DAILIES.filter((d) => !d.free).length; // 27

export const HELPER_TEXT: Record<NonNullable<Daily['helper']>, string> = {
  hints2: '2 shiny hint tokens for your collection', fog: 'a Fog Clearer (your next hint is free)', freeze: 'a streak freeze',
};

export const CHESTS: { at: number; prize: string; toy?: ToyId; hints?: number; sticker?: string; reward?: boolean }[] = [
  { at: 5, prize: 'A lost toy and 2 hint tokens', toy: 'gift', hints: 2 },
  { at: 10, prize: 'A lost toy and a sticker', toy: 'rocket', sticker: 'star' },
  { at: 15, prize: 'A sticker and 3 hint tokens', sticker: 'globe', hints: 3 },
  { at: 20, prize: 'A lost toy and a sticker', toy: 'redrocket', sticker: 'candle' },
  { at: 27, prize: "Your teacher's reward", sticker: 'bell', reward: true },
];

// ---------------------------------------------------------------- side quests
export const SIDE_NARRATION = {
  slots: [N('In the corner of the Agency stood an old slot machine. Yoga found it at a yard sale.'), N('It only takes one kind of coin: a finished daily challenge.'), Y('It gives prizes. And sometimes SNACKS.')],
  gym: [Z('Yoga, point to France.'), N('Yoga pointed at his own tail.'), Z('We need practice.')],
  toys: [N('When the boot taker zoomed around the world, the wind blew toys out of Santa\'s workshop window. One landed in every country.'), Z('Look carefully in every country\'s scene. Santa will want those back.')],
  holly: [N('A red envelope sits on the Agency desk. It says: "Detective Holly Jinglesworth. Case file. Open after the case."')],
};
// Holly's own case file (the Secret Files), opened once the finale is done.
export const HOLLY_FILE: { where: string; seen: string; real: string }[] = [
  { where: 'Germany', seen: 'Holly crossed something out on a photo of your board and ran off.', real: 'The note on Gracie\'s card said 9:01. The closet clock says 9:10. She fixed it.' },
  { where: 'Italy', seen: 'The hoof cast went missing, and Holly had it in her bag.', real: 'The bakery was warm and the cast was melting. She kept it cold in her freezer bag.' },
  { where: 'The Philippines', seen: 'A secret note: "Meet me at the stable. Bring cocoa."', real: 'She was meeting Mrs. Claus, to bring cocoa to the sick boot taker.' },
  { where: 'The Finale', seen: 'She was waiting with cocoa.', real: 'She had the stable logbook, the last clue. It took teamwork to open.' },
];

// The pictures that pop up for a right or a wrong try (her plan's meme reactions).
export const MEMES = {
  win: ['elf', 'f26zq', 'ew5nl', 'elftd', 'to5rz', '16ydgn', 'ad5k5g', '1g49cg'].map((m) => `${A}memes/${m}.jpg`),
  wrong: ['emqlj', 'f50j4', '1f5dtj', '20kpp6', 'dxkay', 'eve0n', '16zhx3', 'qbuq9'].map((m) => `${A}memes/${m}.jpg`),
  detour: ['87s1ya', '1ealwq', '2mxnhg'].map((m) => `${A}memes/${m}.jpg`),
  streak: ['2od9fm', '1zarel', 'ymmg1', 'ekotn', '1f7db5', 'eqrga'].map((m) => `${A}memes/${m}.jpg`),
};
