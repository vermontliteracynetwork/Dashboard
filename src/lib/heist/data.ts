// Holiday Heist (Build Queue 897): the one quest data file. Story, every stop, task, puzzle, daily, errand and toy,
// entered from her plan (docs/holiday-heist/HOLIDAY_HEIST_PLAN.md). Answers are hashes only (see hash.ts); the
// teacher's task builder changes assignment targets on top of this file without a code change.
import type {
  CaseDef, CharId, Choice, ContinentId, Country, Daily, Errand, HiddenId, ItemId, Line, PuzzleDef, Stop, StopId, ToyId,
} from './types';

export const QUEST_START = '2026-12-08';
export const QUEST_LAST_DAY = '2027-01-04';
export const DEFAULT_END = '2027-01-04T23:59:00';
export const MASTER_PASSWORD_LENGTH = 21;

const A = '/heist/';
export const SPR = (n: string) => `${A}chars/${n}.png`;
export const ITEM_PIC = (n: string) => `${A}items/item_${n}.png`;
export const DECO = (n: string) => `${A}deco/${n}.png`;
export const FLAG = (c: string) => `${A}flags/${c}.png`;

// ---------------------------------------------------------------- characters
export interface CharDef { name: string; pic: string; voice: string; rate: number; pitch: number; suspect?: boolean }
export const CHARS: Record<CharId, CharDef> = {
  narrator: { name: 'Narrator', pic: '', voice: 'hh_narrator', rate: 0.95, pitch: 1 },
  yoga: { name: 'Yoga', pic: SPR('yoga'), voice: 'hh_yoga', rate: 1.15, pitch: 1.3 },
  azalea: { name: 'Azalea', pic: SPR('azalea'), voice: 'hh_azalea', rate: 0.9, pitch: 0.92 },
  chief: { name: 'Head Elf', pic: SPR('elf'), voice: 'hh_chief', rate: 0.95, pitch: 0.8 },
  santa: { name: 'Santa', pic: SPR('santa'), voice: 'hh_santa', rate: 0.9, pitch: 0.75 },
  gingerbread: { name: 'Gingerbread Man', pic: SPR('gingerbread'), voice: 'hh_ginger', rate: 1.15, pitch: 1.1, suspect: true },
  cryptoelf: { name: 'Crypto Elf', pic: SPR('cryptoelf'), voice: 'hh_crypto', rate: 1.15, pitch: 1.2, suspect: true },
  influencer: { name: 'Reindeer Influencer', pic: SPR('influencer'), voice: 'hh_influencer', rate: 1.1, pitch: 1.25, suspect: true },
  snowman: { name: 'Snowman', pic: SPR('snowman'), voice: 'hh_snowman', rate: 1, pitch: 1.05, suspect: true },
  cousin: { name: "The Grinch's nice cousin", pic: SPR('cousin'), voice: 'hh_cousin', rate: 1, pitch: 1.15, suspect: true },
  roomba: { name: "Santa's Roomba", pic: SPR('roomba'), voice: 'hh_roomba', rate: 1.05, pitch: 1.1, suspect: true },
  rudolph: { name: 'Rudolph', pic: SPR('rudolph'), voice: 'hh_rudolph', rate: 0.95, pitch: 1.1 },
  penguin: { name: 'Penguins', pic: SPR('penguin'), voice: 'hh_animal', rate: 1.05, pitch: 1.2 },
  giraffe: { name: 'Giraffe', pic: SPR('giraffe'), voice: 'hh_animal', rate: 0.95, pitch: 1.05 },
  elephant: { name: 'Elephant', pic: SPR('elephant'), voice: 'hh_chief', rate: 0.9, pitch: 0.85 },
  lion: { name: 'Lion', pic: SPR('lion'), voice: 'hh_chief', rate: 0.9, pitch: 0.8 },
  llama: { name: 'Llama', pic: SPR('llama'), voice: 'hh_azalea', rate: 0.9, pitch: 1 },
  kangaroo: { name: 'Kangaroo', pic: SPR('kangaroo'), voice: 'hh_ginger', rate: 1.05, pitch: 1 },
  sheep: { name: 'Sheep', pic: SPR('sheep'), voice: 'hh_animal', rate: 1, pitch: 1.2 },
  toucan: { name: 'Toucan', pic: SPR('toucan'), voice: 'hh_animal', rate: 1.1, pitch: 1.25 },
  zebra: { name: 'Zebra', pic: SPR('zebra'), voice: 'hh_animal', rate: 1.1, pitch: 1.1 },
  elf: { name: 'Elf', pic: SPR('elf'), voice: 'hh_crypto', rate: 1.1, pitch: 1.25 },
  reindeer: { name: 'Reindeer', pic: SPR('reindeer'), voice: 'hh_animal', rate: 1, pitch: 1 },
};
export const SUSPECTS: CharId[] = ['gingerbread', 'cryptoelf', 'influencer', 'snowman', 'cousin', 'roomba'];

// ---------------------------------------------------------------- items and toys
export interface ItemDef { name: string; pic: string; desc: string; use: string }
export const ITEMS: Record<ItemId, ItemDef> = {
  badge: { name: 'Detective Badge', pic: ITEM_PIC('detective_badge'), desc: 'Azalea printed it for you. Witnesses only talk to real detectives.', use: 'Show it to witnesses in Case 2.' },
  cast: { name: 'Plaster Boot Print', pic: ITEM_PIC('plaster_boot_print'), desc: 'A plaster cast of the frosty print. It is a split hoof.', use: 'Match it to prints in Case 3.' },
  ring: { name: 'Decoder Ring', pic: ITEM_PIC('decoder_ring'), desc: 'Turn the inner ring to a number, then move each letter back that many places.', use: "Decode the boot taker's notes in Case 4." },
  photo: { name: 'Torn Photo', pic: ITEM_PIC('torn_photo'), desc: 'The top half of a photo. Something red is glowing in it.', use: 'Tape it back together in Case 6.' },
  fixedphoto: { name: 'Fixed Photo', pic: ITEM_PIC('fixed_photo'), desc: 'A blurry figure with a bright red nose, wearing big black boots.', use: 'A big clue for the finale.' },
  tape: { name: 'Tape', pic: ITEM_PIC('tape'), desc: 'Sticky and strong.', use: 'Fix the Torn Photo in Case 6.' },
  goggles: { name: 'Snow Goggles', pic: ITEM_PIC('snow_goggles'), desc: 'For seeing in a blizzard.', use: 'Put them on Yoga in Antarctica.' },
  scroll: { name: 'Password Scroll', pic: ITEM_PIC('password_scroll'), desc: 'Every daily challenge adds one letter.', use: 'The Master Password in Case 6.' },
  key: { name: 'Stable Key', pic: ITEM_PIC('stable_key'), desc: 'It opens the Reindeer Stable at the North Pole.', use: 'The finale.' },
  cane: { name: 'Candy Cane', pic: DECO('trinket_05_candy_cane'), desc: "From the hooks in Santa's sock closet.", use: 'Someone in France loves candy canes.' },
  croissant: { name: 'Croissant', pic: ITEM_PIC('croissant'), desc: 'Warm, flaky, and hidden on the dashboard.', use: 'It opens a secret tunnel from France.' },
  hotsauce: { name: 'Hot Sauce', pic: ITEM_PIC('hot_sauce'), desc: 'From the taco stand in Mexico.', use: 'Yoga offers it to everyone. Nobody wants it.' },
  mappiece: { name: 'Map Pieces', pic: ITEM_PIC('map_piece'), desc: 'One for every continent you land on.', use: 'Four pieces show every route on the map.' },
  boots: { name: "Santa's Boots", pic: ITEM_PIC('santas_boots'), desc: 'Black boots with gold buckles. Sniffed, just a little.', use: 'Back to Santa.' },
  hoofboots: { name: 'Fuzzy Hoof Boots', pic: ITEM_PIC('hoof_boots'), desc: "Santa's gift to Rudolph.", use: 'Warm hooves forever.' },
};

export interface ToyDef { name: string; pic: string; where: string }
const TOY = (n: number) => `${A}toys/toy${n}.png`;
export const TOYS: Record<ToyId, ToyDef> = {
  telephone: { name: 'Telephone', pic: TOY(110), where: 'Case 1, the North Pole' },
  skate: { name: 'Roller Skate', pic: TOY(153), where: 'Case 2' },
  kite: { name: 'Kite', pic: TOY(16), where: 'Case 3' },
  car: { name: 'Toy Car', pic: TOY(20), where: 'Case 4' },
  watergun: { name: 'Water Toy', pic: TOY(226), where: 'Case 5' },
  handheld: { name: 'Handheld Game', pic: TOY(250), where: 'Case 6, Antarctica' },
  castle: { name: 'Castle', pic: TOY(383), where: 'The finale' },
  truck: { name: 'Monster Truck', pic: TOY(48), where: 'Off the main path' },
  soccer: { name: 'Soccer Ball', pic: TOY(5), where: 'Off the main path' },
  dartboard: { name: 'Dartboard', pic: TOY(302), where: 'Off the main path' },
  crystal: { name: 'Crystal', pic: TOY(283), where: 'A secret tunnel' },
  gift: { name: 'Gift Box', pic: TOY(429), where: 'Milestone chest, 5 dailies' },
  rocket: { name: 'Rocket', pic: TOY(504), where: 'Milestone chest, 10 dailies' },
  redrocket: { name: 'Red Rocket', pic: TOY(58), where: 'Milestone chest, 20 dailies' },
  cube: { name: 'Puzzle Cube', pic: TOY(87), where: 'All 7 Geography Gym stickers' },
};
export const TOY_ORDER: ToyId[] = ['telephone', 'skate', 'kite', 'car', 'watergun', 'handheld', 'castle', 'truck', 'soccer', 'dartboard', 'crystal', 'gift', 'rocket', 'redrocket', 'cube'];
export const CASE_TOYS: Record<number, ToyId> = { 1: 'telephone', 2: 'skate', 3: 'kite', 4: 'car', 5: 'watergun', 6: 'handheld', 7: 'castle' };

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
  { id: 'approved', name: 'Azalea Approved', pic: DECO('decor_04_gilded_wreath') },
  { id: 'sleigh', name: 'Golden Sleigh', pic: DECO('decor_10_silver_bell') },
  { id: 'globetrotter', name: 'Globe Trotter', pic: DECO('trinket_03_gold_bauble') },
];

// ---------------------------------------------------------------- countries (the country guide)
export const CONTINENTS: Record<ContinentId, string> = { na: 'North America', sa: 'South America', eu: 'Europe', af: 'Africa', as: 'Asia', oc: 'Oceania', an: 'Antarctica' };
const C = (code: string, name: string, continent: ContinentId, capital: string, hello: string, food: string, fun: string, christmas: string, helloSay?: string, helloLang?: string): Country =>
  ({ code, name, continent, capital, hello, food, fun, christmas, helloSay, helloLang, flag: FLAG(code) });
export const COUNTRIES: Record<string, Country> = {
  np: { code: 'np', name: 'North Pole', continent: 'na', capital: 'No capital: it is frozen ocean in the Arctic', hello: 'Story only', food: "Santa's cookies", fun: 'Polar bears live in the Arctic.', christmas: "Santa's workshop, in our story.", flag: DECO('decor_11_star') },
  ca: C('ca', 'Canada', 'na', 'Ottawa', '"Hello!" and "Bonjour!" (English and French)', 'Poutine, maple syrup', 'Hockey is the national winter sport.', "Toronto's Santa Claus Parade began in 1913. In Newfoundland, people in costumes go door to door. It is called mummering.", 'Hello! Bonjour!'),
  us: C('us', 'USA', 'na', 'Washington, D.C.', '"Hello!" (English)', 'Apple pie, hot dogs', 'Jazz and country music started here.', 'Families decorate their homes, swap gifts, share a big Christmas meal and send Christmas cards.', 'Hello!'),
  mx: C('mx', 'Mexico', 'na', 'Mexico City', '"¡Hola!" (Spanish)', 'Tacos, tamales', 'Mariachi bands play here.', 'Las Posadas runs from December 16 to 24: nightly parades that end with a piñata party. On January 6, the Three Kings bring presents.', 'Hola!', 'es-MX'),
  gb: C('gb', 'United Kingdom', 'eu', 'London', '"Hello!" (English)', 'Fish and chips, tea', 'The Beatles came from Liverpool.', 'Father Christmas brings gifts. Boxing Day, December 26, is for visiting family.', 'Hello!', 'en-GB'),
  fr: C('fr', 'France', 'eu', 'Paris', '"Bonjour!" (French)', 'Croissants, cheese', 'The Eiffel Tower is in Paris.', "Père Noël fills children's polished shoes with sweets. St. Nicholas Day is December 6.", 'Bonjour!', 'fr-FR'),
  it: C('it', 'Italy', 'eu', 'Rome', '"Ciao!" (Italian)', 'Pizza, pasta, gelato', 'Opera started in Italy.', 'Families set up a nativity scene called a presepe. Babbo Natale brings gifts, and some families swap gifts on January 6.', 'Ciao!', 'it-IT'),
  no: C('no', 'Norway', 'eu', 'Oslo', '"Hei!" (Norwegian)', 'Brown cheese, salmon', 'You can see the northern lights.', 'Children wait for the Julenisse, who brings presents on Christmas Eve.', 'Hei!', 'nb-NO'),
  eg: C('eg', 'Egypt', 'af', 'Cairo', '"Marhaban!" (Arabic)', 'Koshari: rice, lentils and pasta', 'The pyramids and the Nile River are here.', 'Christians here celebrate on January 7 and give kahk, sweet biscuits. Baba Noël leaves presents.', 'Marhaban!', 'ar-EG'),
  ke: C('ke', 'Kenya', 'af', 'Nairobi', '"Jambo!" (Swahili)', 'Ugali, nyama choma (grilled meat)', 'Safaris and Maasai dancing.', 'People travel home to family. The Christmas greeting is "Heri ya Krismasi!"', 'Jambo!'),
  in: C('in', 'India', 'as', 'New Delhi', '"Namaste!" (Hindi; India has many languages)', 'Samosas, naan', 'Bollywood movies and dance.', 'Star lanterns hang between houses, and some families decorate banana or mango trees.', 'Namaste!', 'hi-IN'),
  cn: C('cn', 'China', 'as', 'Beijing', '"Nǐ hǎo!" (Mandarin)', 'Dumplings, noodles', 'Pandas and the Great Wall.', 'People give apples wrapped in paper on Christmas Eve. The word for apple sounds like the word for peace.', 'Ni hao!', 'zh-CN'),
  jp: C('jp', 'Japan', 'as', 'Tokyo', '"Konnichiwa!" (Japanese)', 'Sushi, ramen', 'Anime and sumo wrestling.', 'Many families eat fried chicken and a strawberry sponge cake. Santa is called Santa-san.', 'Konnichiwa!', 'ja-JP'),
  za: C('za', 'South Africa', 'af', '3 capitals: Pretoria, Cape Town and Bloemfontein', '"Sawubona!" (Zulu; it has 12 official languages)', 'A braai (barbecue)', 'Penguins live on its beaches.', 'Christmas is in summer, so families have a braai on Christmas Day.', 'Sawubona!'),
  br: C('br', 'Brazil', 'sa', 'Brasília', '"Olá!" (Portuguese)', 'Feijoada (bean stew), brigadeiros', 'Samba music and the Amazon rainforest.', 'Papai Noel brings gifts, nativity scenes sit outside churches, and fireworks mark the end of the year.', 'Olá!', 'pt-BR'),
  pe: C('pe', 'Peru', 'sa', 'Lima', '"¡Hola!" (Spanish)', 'Ceviche, and thousands of kinds of potatoes', 'Machu Picchu and llamas.', 'Chocolatadas are parties with hot chocolate and panetón. Nativity scenes can include llamas and alpacas.', 'Hola!', 'es-PE'),
  au: C('au', 'Australia', 'oc', 'Canberra (not Sydney!)', '"G\'day!" (English)', 'Meat pies, pavlova', 'Kangaroos, koalas and the didgeridoo.', 'Christmas is in summer, so families go to the beach and sing carols there.', "G'day!", 'en-AU'),
  nz: C('nz', 'New Zealand', 'oc', 'Wellington', '"Kia ora!" (Maori and English)', 'Pavlova, kiwifruit', 'The haka, and more sheep than people.', 'The red-flowered pōhutukawa is the Christmas tree. Santa may wear jandals (flip-flops).', 'Kia ora!', 'en-NZ'),
  ar: C('ar', 'Argentina', 'sa', 'Buenos Aires', '"¡Hola!" (Spanish)', 'Empanadas, dulce de leche', 'The tango.', 'Christmas Eve dinner is late, and at midnight paper lanterns float into the sky.', 'Hola!', 'es-AR'),
  aq: { code: 'aq', name: 'Antarctica', continent: 'an', capital: 'No capital and no country: the coldest continent', hello: 'Visiting scientists speak many languages', food: 'Food is shipped or flown in', fun: 'Penguins. In December it is summer, and the sun barely sets.', christmas: 'No local traditions: only scientists visit.', flag: FLAG('aq') },
  ng: C('ng', 'Nigeria', 'af', 'Abuja', '"Sannu!" (Hausa)', 'Jollof rice', 'Nollywood makes lots of movies.', 'Families gather for big meals and church.', 'Sannu!'),
  ma: C('ma', 'Morocco', 'af', 'Rabat', '"Salam!" (Arabic)', 'Couscous, tagine', 'The Sahara Desert starts here.', 'A small number of people celebrate with family meals.', 'Salam!'),
};
export const QUEST_COUNTRIES = ['ca', 'us', 'mx', 'gb', 'fr', 'it', 'no', 'eg', 'ke', 'in', 'cn', 'jp', 'za', 'br', 'pe', 'au', 'nz', 'ar'];
export const placeOf = (s: StopId) => (s === 'stable' ? 'np' : s);

// ---------------------------------------------------------------- cases
export const CASES: CaseDef[] = [
  { no: 1, title: 'Suspect Number One', clears: [] },
  { no: 2, title: 'The Scene of the Sniff', clears: ['snowman', 'gingerbread'], ending: [
    { who: 'narrator', text: 'Back at the Agency, Azalea pinned the clues to her evidence board.' },
    { who: 'azalea', text: 'The boot taker has hooves. The Snowman has no feet. The Gingerbread Man has tiny feet.' },
    { who: 'narrator', text: 'She drew two big red X\'s.' },
    { who: 'azalea', text: 'Two suspects cleared. Four to go.' },
  ] },
  { no: 3, title: 'Elf Encryption', clears: [], ending: [
    { who: 'narrator', text: 'Azalea added the decoded words to the board: WARM. SAFE.' },
    { who: 'azalea', text: '"The boots are warm and safe." Our boot taker is taking good care of them.' },
  ] },
  { no: 4, title: 'Christmas Eve Panic', clears: ['cryptoelf', 'influencer'], opening: [
    { who: 'narrator', text: 'It was almost Christmas Eve, and Santa still had no boots.' },
    { who: 'narrator', text: 'Santa reached for his spare boots, the two loaves of bread. They were gone. Yoga had crumbs on his face.' },
    { who: 'yoga', text: 'I panicked. They smelled AMAZING.' },
    { who: 'santa', text: "I'll fly in my socks." },
    { who: 'narrator', text: 'His toes were chilly. Yoga lent Santa his own slippers. They were chewed. And wet.' },
    { who: 'narrator', text: 'Santa wore them anyway.' },
    { who: 'azalea', text: 'We have to hurry.' },
    { who: 'narrator', text: 'She pulled out the Decoder Ring.' },
  ], ending: [
    { who: 'narrator', text: "Santa flew all Christmas Eve in Yoga's chewed slippers. Every present was delivered. Santa's toes were not happy." },
    { who: 'azalea', text: 'The crypto Elf never had boots. The influencer was live on camera.' },
    { who: 'narrator', text: "Two more red X's." },
    { who: 'azalea', text: 'Two suspects left.' },
  ] },
  { no: 5, title: 'Nobody Did It?!', clears: ['roomba', 'cousin'], opening: [
    { who: 'narrator', text: 'Christmas was over. The presents were opened. But the boots were still missing.' },
    { who: 'narrator', text: 'Yoga lay on the floor of the plane.' },
    { who: 'yoga', text: "We're never going to find them. Santa will wear bread on his feet FOREVER. This is the saddest day of my whole life." },
    { who: 'narrator', text: 'Azalea patted his head.' },
    { who: 'azalea', text: 'Get up, you dramatic dog. You said that about bath day too. We have two suspects left.' },
  ], ending: [
    { who: 'narrator', text: 'At the Agency, Azalea crossed out the last two suspects.' },
    { who: 'azalea', text: "Santa's Roomba was cleaning the Great Wall. The Grinch's cousin was baking cookies." },
    { who: 'narrator', text: "Six red X's. Zero suspects." },
    { who: 'yoga', text: 'NOBODY DID IT?!' },
    { who: 'narrator', text: 'Azalea looked at all the clues. Hoofprints. A red glow. The word COLD.' },
    { who: 'azalea', text: 'Somebody did it. Somebody we forgot.' },
  ] },
  { no: 6, title: 'Cold Feet', clears: [] },
  { no: 7, title: 'The Reindeer Stable', clears: [] },
];

// ---------------------------------------------------------------- stops (the walkthrough)
const N = (text: string): Line => ({ who: 'narrator', text });
const Y = (text: string): Line => ({ who: 'yoga', text });
const Z = (text: string): Line => ({ who: 'azalea', text });
const L = (who: CharId, text: string): Line => ({ who, text });
const ring = (stop: StopId): Stop['tasks'][number] => ({ id: `${stop}-ring`, kind: 'puzzle', puzzle: `ring-${stop}`, label: "Decode the boot taker's note", detail: 'Drag the Decoder Ring onto the note', gives: ['photo'] });
const tapeGoggles: ItemId[] = ['tape', 'goggles'];
const toAq = (label: string, pic: string): Choice[] => [{ id: 'aq', label, to: 'aq', pic, points: 'brain' }];

export const STOPS: Record<StopId, Stop> = {
  np: {
    id: 'np', caseNo: 1, title: "Santa's Sock Closet", bg: 'closet', props: [], cast: ['yoga', 'azalea', 'chief'],
    intro: [
      N('It was a quiet night at the North Pole. Too quiet. Even the snow was tiptoeing.'),
      N('Then a very loud "HO HO NOOOO!" came from Santa\'s sock closet.'), L('santa', 'MY BOOTS! MY FAVORITE BOOTS ARE GONE!'),
      N('The Head Elf ran in with a clipboard. The Head Elf always has a clipboard. He found a dog asleep in a giant pile of socks.'),
      N('The dog was Yoga. He was snoring. He was drooling. He had a sock on his head.'),
      L('chief', 'Aha! Dog fur on the boot box! Yoga, you are Suspect Number One!'),
      N('He stuck a big gold sticker on Yoga\'s nose. It said SUSPECT NUMBER ONE.'),
      Y('BORK?! I didn\'t take them! I only SNIFFED them! A little! Okay, a lot!'),
      N('Then Santa sneezed so hard that the closet door slammed shut. CLICK went the silly sock lock. Yoga was stuck inside with 4,000 socks.'),
      N('A cat popped her head through the little round window. It was Azalea, the smartest cat at the North Pole.'),
      Z('Sniffing boots is gross. But you are not a boot taker. Let\'s get you out of there.'),
    ],
    tasks: [
      { id: 'np-lock', kind: 'puzzle', puzzle: 'np-lock', label: 'Open the sock closet', detail: 'Count the pictures on the sock lock', gives: ['cane'], after: [N('CLICK. The lock popped open. A candy cane dropped off its hook. Yoga tumbled out with 12 socks stuck to his fur.'), Y('FREEDOM! I mean... thank you.')] },
      { id: 'np-chief', kind: 'talk', label: 'Question the Head Elf', detail: 'Tap questions in his bubble', needs: ['np-lock'], talk: { who: 'chief', questions: [
        { q: 'Why me?', a: [L('chief', 'Your fur was on the boot box. I wrote it down. On my clipboard.'), Y('My fur is on EVERYTHING. It is on the ceiling. Nobody knows how.')] },
        { q: 'When did the boots go missing?', a: [L('chief', 'At 9:00 p.m. exactly. I checked my clipboard twice.')] },
        { q: 'Was anything else weird?', key: true, a: [L('chief', "There were frosty hoofprints by the closet. But dogs don't have hooves... do they?"), Y('I have PAWS. Look at my beautiful paws.')] },
      ] } },
      { id: 'np-badge', kind: 'app', app: 'assess', label: 'Get your Detective Badge', detail: 'Add the Assessments app to your dashboard', gives: ['badge'], after: [Z('Detectives need a badge. You added my badge scanner, so here you go.'), N('A shiny Detective Badge printed out.')] },
    ],
    outro: [
      L('chief', 'Fine. You have until January 4 to find the real boot taker. If you don\'t, Santa has to wear his spare boots.'),
      Y('What are his spare boots?'), L('chief', 'Two loaves of bread.'), Y('...I would eat those.'),
      N('Azalea pointed at the hoofprints. They led right off the edge of the map.'),
    ],
    choices: [
      { id: 'ca', label: "Follow the smell with Yoga's nose", to: 'ca', pic: SPR('yoga'), points: 'bork' },
      { id: 'us', label: 'Check the security cams with Azalea', to: 'us', pic: SPR('azalea'), points: 'brain' },
    ],
    toy: 'telephone',
    azaleaTip: 'The lock has 4 pictures. Count each one in this closet.',
  },
  ca: {
    id: 'ca', caseNo: 2, title: 'Canada', bg: 'snow', props: ['lm_maple', 'lm_tree'], cast: ['yoga', 'azalea', 'gingerbread'],
    intro: [
      N("Yoga's doghouse plane landed in the snow in Canada."),
      N('Yoga sniffed the air.'), Y('I SMELL PANCAKES. And syrup. And... boots!'),
      N('A Gingerbread Man skated by on a frozen pond. He talked like a sports announcer.'),
      L('gingerbread', 'AND HERE COMES A DOG AND A CAT, FOLKS! WHAT A DAY FOR HOCKEY!'),
      Z('We need a witness who can use an indoor voice.'),
    ],
    tasks: [
      { id: 'ca-ginger', kind: 'talk', label: 'Interview the Gingerbread Man', detail: 'Show him your badge first', talk: { who: 'gingerbread', needs: 'badge', gate: [L('gingerbread', 'NO BADGE, NO INTERVIEW, FOLKS! THOSE ARE THE RULES!')], questions: [
        { q: 'Did you see anything?', key: true, a: [L('gingerbread', 'A RED GLOW ZOOMED ACROSS THE SKY AT 9:00! WHAT A PLAY!')] },
        { q: 'What did it smell like?', key: true, a: [L('gingerbread', 'It smelled like TEA! And then like STINKY CHEESE! The crowd goes wild!'), Z('Tea means the UK. Stinky cheese means France.')] },
        { q: 'Did you take the boots?', a: [L('gingerbread', 'ME? Look at these tiny feet, folks! Tiny little nubs!')] },
      ] } },
      { id: 'ca-math', kind: 'questions', count: 20, setByTeacher: true, label: 'Power the Sniff-o-Meter', detail: 'Answer 20 math questions in your math game', after: [Z('My Sniff-o-Meter runs on math. It is fully charged.')] },
      { id: 'ca-cast', kind: 'puzzle', puzzle: 'bootprint-ca', label: 'Make a boot print cast', detail: 'Which outline matches the frosty print?', gives: ['cast'], after: [Z('Look. A hoof. Not a paw.'), Y('SO IT WASN\'T ME!'), N('He did three happy spins and slid across the pond on his belly like a furry hockey puck.')] },
    ],
    outro: [], choices: [
      { id: 'gb', label: 'Follow the tea smell', to: 'gb', pic: DECO('trinket_19_cocoa'), points: 'brain' },
      { id: 'fr', label: 'Follow the cheese smell', to: 'fr', pic: ITEM_PIC('croissant'), points: 'bork' },
    ],
    azaleaTip: 'Witnesses only talk once they see your badge. Drag it onto them.',
  },
  us: {
    id: 'us', caseNo: 2, title: 'USA', bg: 'shoe', props: ['lm_shop'], cast: ['yoga', 'azalea', 'snowman'],
    intro: [
      N('The plane landed on top of the biggest shoe store in the world.'),
      N('Yoga pressed his nose on the window.'), Y('So. Many. Shoes. This is heaven.'),
      Z('Focus. This store has security cameras. If the boot taker flew past, the cameras saw it.'),
      N('But the camera room was locked. A sign said: "Password is hidden in your music."'),
    ],
    tasks: [
      { id: 'us-paw', kind: 'hidden', hidden: 'paw', label: 'Find the paw print', detail: 'A tiny paw print is hidden in the Music app', after: [N('The camera room door slid open.')] },
      { id: 'us-cams', kind: 'puzzle', puzzle: 'us-cams', label: 'Watch the footage', detail: 'Find 5 differences between 8:59 and 9:01', needs: ['us-paw'] },
      { id: 'us-snowman', kind: 'talk', label: 'Interview the Snowman', detail: 'Show him your badge first', talk: { who: 'snowman', needs: 'badge', gate: [L('snowman', 'I d-d-don\'t talk to strangers. Are you even detectives?')], questions: [
        { q: 'Did you take the boots?', key: true, a: [L('snowman', 'I couldn\'t take boots. I don\'t even have feet!')] },
        { q: 'Why are you melting?', a: [L('snowman', 'I\'m n-n-nervous! Detectives make me drippy.')] },
        { q: 'Did you see anything?', a: [L('snowman', 'A red glow on the roof. Then frost everywhere.')] },
      ] } },
      { id: 'us-cast', kind: 'puzzle', puzzle: 'bootprint-us', label: 'Make a boot print cast', detail: 'Which outline matches the frosty print?', gives: ['cast'], after: [Z('A hoof. Our boot taker has hooves.')] },
    ],
    outro: [], choices: [
      { id: 'it', label: 'The pizza box clue', to: 'it', pic: SPR('lm_pizza'), points: 'bork' },
      { id: 'no', label: 'The reindeer antler clue', to: 'no', pic: SPR('reindeer'), points: 'brain' },
      { id: 'mx', label: 'Yoga smells tacos', to: 'mx', pic: SPR('lm_taco'), points: 'bork', detour: 'truck' },
    ],
    azaleaTip: 'The camera room password is hidden in your music. Check the Music app.',
  },
  mx: {
    id: 'mx', caseNo: 2, title: 'Mexico', bg: 'taco', props: ['lm_taco'], cast: ['yoga', 'azalea'], detour: true,
    intro: [N('Yoga ran off. Azalea found him at a taco stand with 40 tacos.'), Z('Not one clue here. Just tacos.'), Y('These tacos are ALL clues. Delicious clues.')],
    tasks: [
      { id: 'mx-video', kind: 'video', setByTeacher: true, label: 'Drag Yoga back', detail: 'Watch the Christmas video to the end', gives: ['hotsauce'], after: [N('Yoga finally came back. He was holding a bottle of hot sauce.'), Y('For the suspects. Everyone loves hot sauce.')] },
    ],
    outro: [], choices: [{ id: 'us', label: 'Fly back to the USA', to: 'us', pic: FLAG('us'), points: 'brain' }],
    azaleaTip: 'No clues here. Watch the video to get Yoga back on the plane.',
  },
  gb: {
    id: 'gb', caseNo: 3, title: 'United Kingdom', bg: 'london', props: ['lm_bigben'], cast: ['yoga', 'azalea'],
    intro: [
      N('The plane landed in London, right next to a giant clock called Big Ben.'), N('BONG. BONG. BONG.'),
      N('Yoga covered his ears.'), Y('WHY IS THE CLOCK YELLING?'),
      N('Azalea spotted frost on the clock\'s face.'), Z('The boot taker flew right past here.'),
      N('A note was frozen to the clock. It said: "Left at 2:15. Flew 3 hours."'),
    ],
    tasks: [
      { id: 'gb-print', kind: 'use', label: 'Match the print', detail: 'Drag the Plaster Boot Print onto the frosty print', use: { item: 'cast', target: 'the frosty print on the clock', prop: SPR('lm_hoofprint'), result: [N('It fits! The clock tower door creaked open.')] } },
      { id: 'gb-clock', kind: 'puzzle', puzzle: 'gb-clock', label: 'When did the boot taker land?', detail: 'Move the hands on the clock', needs: ['gb-print'] },
      { id: 'gb-ring', kind: 'puzzle', puzzle: 'gb-ring', label: 'Turn the cipher wheel', detail: 'The landing hour sets the wheel', needs: ['gb-clock'], gives: ['ring'] },
      { id: 'gb-alchemy', kind: 'time', app: '/student/alchemy', minutes: 10, setByTeacher: true, label: "Give Azalea's brain a break", detail: 'Play Alchemy for 10 minutes', after: [Z('My brain needed that.')] },
    ],
    outro: [Y('Warm? The boot taker wants to be warm? ME TOO. I love warm.'), Z('Somewhere hot. Pyramids, or a safari?')],
    choices: [
      { id: 'eg', label: 'Pyramids', to: 'eg', pic: SPR('lm_pyramid'), points: 'brain' },
      { id: 'ke', label: 'Safari', to: 'ke', pic: SPR('giraffe'), points: 'bork' },
    ],
    azaleaTip: 'Count forward one hour at a time from 2:15.',
  },
  fr: {
    id: 'fr', caseNo: 3, title: 'France', bg: 'paris', props: ['lm_eiffel'], cast: ['yoga', 'azalea', 'cryptoelf'],
    intro: [
      N('The plane landed under the Eiffel Tower in Paris.'), N('Yoga smelled fresh bread. His tail went wild.'),
      Y('CROISSANTS. I must have all of them.'),
      N('A little Elf sat at a café, staring at his phone. It was the crypto Elf.'),
      L('cryptoelf', 'BootCoin is going to the moon!'),
      N('Then he saw the detectives and hid behind his menu.'),
      Z("He's hiding something. And he only speaks to people who speak French."),
    ],
    tasks: [
      { id: 'fr-match', kind: 'puzzle', puzzle: 'fr-match', label: 'French lesson: match the words', detail: 'Tap a word to hear it in French' },
      { id: 'fr-listen', kind: 'puzzle', puzzle: 'fr-listen', label: 'French lesson: tap the word you hear', detail: 'Listen, then pick the picture', needs: ['fr-match'] },
      { id: 'fr-greet', kind: 'puzzle', puzzle: 'fr-greet', label: 'French lesson: say hello', detail: 'Pick the right greeting', needs: ['fr-listen'] },
      { id: 'fr-elf', kind: 'talk', label: 'Interview the crypto Elf', detail: 'He wants a treat first', needs: ['fr-greet'], talk: { who: 'cryptoelf', needs: 'cane', gate: [L('cryptoelf', 'Non, non. No talking without a treat. Something striped, maybe?')], questions: [
        { q: 'Did you take the boots?', key: true, a: [L('cryptoelf', 'I wanted to sell BootCoin. But I never had any boots! I saw a red glow fly south.')] },
        { q: 'What is BootCoin?', a: [L('cryptoelf', 'It\'s the future! It is also worth zero.')] },
      ] } },
      { id: 'fr-paw', kind: 'puzzle', puzzle: 'fr-paw', label: "Crack the Elf's phone", detail: 'Use the paw-print key', needs: ['fr-elf'], gives: ['ring'] },
      { id: 'fr-croissant', kind: 'hidden', hidden: 'croissant', optional: true, label: 'Secret: a croissant on your dashboard', detail: 'Something smells buttery on your dashboard...', gives: ['croissant'] },
    ],
    outro: [L('cryptoelf', 'Au revoir!'), N('Yoga waved with a croissant in his mouth.')],
    choices: [
      { id: 'in', label: 'The spicy smell', to: 'in', pic: SPR('lm_stall'), points: 'bork' },
      { id: 'cn', label: 'The Great Wall postcard', to: 'cn', pic: SPR('lm_wall'), points: 'brain' },
      { id: 'jp', label: 'The croissant tunnel', to: 'jp', pic: ITEM_PIC('croissant'), points: 'bork', secret: 'croissant', detour: 'crystal' },
    ],
    azaleaTip: 'Tap every French word to hear it. The Elf loves candy canes.',
  },
  it: {
    id: 'it', caseNo: 3, title: 'Italy', bg: 'rome', props: ['lm_pizza'], cast: ['yoga', 'azalea', 'influencer'],
    intro: [
      N('The plane landed in Rome, next to a pizza shop.'),
      N('The Reindeer influencer was there, filming a livestream.'), L('influencer', 'Hey besties! Tap that like button! Tap it like a happy hoof!'),
      Z('She has hooves. Suspicious.'), Y('She has PIZZA. Also suspicious.'),
    ],
    tasks: [
      { id: 'it-print', kind: 'use', label: 'Match the print', detail: 'Drag the Plaster Boot Print onto her hoof', use: { item: 'cast', target: "the influencer's hoof", who: 'influencer', result: [N("It doesn't fit. Her hooves are too small."), L('influencer', 'Rude! My hooves are petite.')] } },
      { id: 'it-song', kind: 'song', setByTeacher: true, label: 'Find the new song', detail: 'Open the new song in the Music app', after: [L('influencer', 'My new song has a secret code. Count the toppings!')] },
      { id: 'it-pizza', kind: 'puzzle', puzzle: 'it-pizza', label: 'The pizza code', detail: 'Count the toppings on the slice', needs: ['it-song'], gives: ['ring'], after: [N('Her phone unlocked. A message from a stranger said: WARM SAFE.')] },
    ],
    outro: [N('The livestream showed the time: 9:00 p.m. on the night the boots went missing.'), Z('She was live the whole time. Not our boot taker.')],
    choices: [
      { id: 'cn', label: 'The Great Wall', to: 'cn', pic: SPR('lm_wall'), points: 'brain' },
      { id: 'jp', label: 'Sushi', to: 'jp', pic: SPR('lm_sushi'), points: 'bork' },
    ],
    azaleaTip: 'Her new song is in the Music app. Then count the toppings.',
  },
  no: {
    id: 'no', caseNo: 3, title: 'Norway', bg: 'farm', props: ['lm_barn'], cast: ['yoga', 'azalea', 'reindeer'],
    intro: [
      N('The plane landed at a snowy reindeer farm in Norway. There were reindeer everywhere.'),
      N("Yoga's eyes went huge."), Y('SO MANY HOOVES. I MUST SNIFF THEM ALL.'),
      Z("You can't sniff a whole farm. Let's find out who was where."),
    ],
    tasks: [
      { id: 'no-logic', kind: 'puzzle', puzzle: 'no-logic', label: 'Who sleeps where?', detail: 'Put each reindeer in a stall', after: [Z('All three were asleep. The boot taker is not here.')] },
      { id: 'no-plot', kind: 'puzzle', puzzle: 'no-plot', label: 'Plot the hoofprints', detail: 'Put the points on the grid', needs: ['no-logic'], gives: ['ring'] },
      { id: 'no-game', kind: 'game', count: 1, setByTeacher: true, label: 'Play the set game', detail: 'Finish a round of your set Arcade game' },
    ],
    outro: [Z('A red herring. That means a fake clue.'), Y('I would eat a red herring.')],
    choices: [
      { id: 'jp', label: 'East', to: 'jp', pic: SPR('lm_torii'), points: 'brain' },
      { id: 'za', label: "South, where it's warm", to: 'za', pic: SPR('penguin'), points: 'bork' },
    ],
    azaleaTip: 'Go across first, then up.',
  },
  eg: {
    id: 'eg', caseNo: 4, title: 'Egypt', bg: 'desert', props: ['lm_pyramid'], cast: ['yoga', 'azalea'],
    intro: [N('The plane landed in the sand, next to the pyramids. It was SO hot.'), N('Yoga rolled in the sand to cool off. It did not work.')],
    tasks: [
      { id: 'eg-hiero', kind: 'puzzle', puzzle: 'eg-hiero', label: 'Read the hieroglyphs', detail: 'Four symbols are carved fresh' },
      ring('eg'),
      { id: 'eg-math', kind: 'questions', count: 15, setByTeacher: true, label: 'Math in the pyramid', detail: 'Answer 15 math questions' },
    ],
    outro: [Y('THE BOOT TAKER IS A FROG?!'), Z('No. FROG decodes to COLD. Keep up.')],
    choices: [{ id: 'br', label: 'Fly west to Brazil', to: 'br', pic: SPR('lm_palm'), points: 'brain' }],
    azaleaTip: 'Use the key on the wall. Then drag the Decoder Ring onto the note.',
  },
  ke: {
    id: 'ke', caseNo: 4, title: 'Kenya', bg: 'savanna', props: ['lm_acacia'], cast: ['yoga', 'azalea', 'giraffe', 'elephant', 'lion'],
    intro: [N('The plane landed on a safari. A giraffe, a lion and an elephant were waiting.'), Z('Witnesses! Tall ones.')],
    tasks: [
      { id: 'ke-animals', kind: 'talk', label: 'Interview the animals', detail: 'Ask each animal what they saw', talk: { who: 'giraffe', questions: [
        { q: 'Ask the giraffe', key: true, a: [L('giraffe', 'I saw a red glow fly over the clouds.')] },
        { q: 'Ask the elephant', key: true, a: [L('elephant', 'It went west, over the ocean.')] },
        { q: 'Ask the lion', a: [N('The lion is asleep. He snores like a motorcycle. A very sleepy motorcycle.')] },
      ] } },
      { id: 'ke-map', kind: 'map', label: 'Map of Africa', detail: 'Tap the 5 countries Azalea names', map: { mode: 'country', targets: ['eg', 'ke', 'za', 'ng', 'ma'], say: 'Tap Egypt, Kenya, South Africa, Nigeria and Morocco.' } },
      ring('ke'),
    ],
    outro: [],
    choices: [
      { id: 'br', label: 'West over the ocean', to: 'br', pic: SPR('lm_palm'), points: 'brain' },
      { id: 'pe', label: 'The mountain postcard', to: 'pe', pic: SPR('lm_mountain'), points: 'brain' },
      { id: 'eg', label: 'Follow the zebra', to: 'eg', pic: SPR('zebra'), points: 'bork', detour: 'soccer', say: [N('Yoga chased a zebra for miles and miles. They ended up back in Egypt.')] },
    ],
    azaleaTip: 'Ask every animal. Egypt is in the top right of Africa.',
  },
  in: {
    id: 'in', caseNo: 4, title: 'India', bg: 'market', props: ['lm_stall'], cast: ['yoga', 'azalea', 'snowman'],
    intro: [N('The plane landed in a busy market full of spices. Yoga sneezed 14 times.'), N('The Snowman was there on vacation, melting into a puddle.'), L('snowman', 'Why did I come somewhere HOT?')],
    tasks: [
      { id: 'in-backward', kind: 'puzzle', puzzle: 'in-backward', label: 'The backward message', detail: 'A voice message plays as gibberish' },
      { id: 'in-elephant', kind: 'hidden', hidden: 'elephant', label: 'Find the elephant sticker', detail: 'An elephant sticker is hidden on your dashboard' },
      ring('in'),
    ],
    outro: [],
    choices: [
      { id: 'pe', label: 'The mountain postcard', to: 'pe', pic: SPR('lm_mountain'), points: 'brain' },
      { id: 'au', label: 'The kangaroo stamp', to: 'au', pic: SPR('kangaroo'), points: 'bork' },
    ],
    azaleaTip: 'Try the buttons under the message.',
  },
  cn: {
    id: 'cn', caseNo: 4, title: 'China', bg: 'wall', props: ['lm_wall'], cast: ['yoga', 'azalea', 'roomba'],
    intro: [N('The plane landed on the Great Wall. It was very long. Very, very long.'), N("Far away, something was beeping. It was Santa's Roomba, cleaning the wall.")],
    tasks: [
      { id: 'cn-maze', kind: 'puzzle', puzzle: 'cn-maze', label: 'Reach the Roomba', detail: 'Guide Yoga along the wall', gives: ['photo'], after: [L('roomba', 'BEEP. My camera took a photo at 9:00. Here, half of it.'), N('One photo showed half of a red glow.')] },
      ring('cn'),
      { id: 'cn-game', kind: 'game', count: 1, setByTeacher: true, label: 'Play the set game', detail: 'Finish a round of your set Arcade game' },
    ],
    outro: [Y('THE BOOT TAKER IS A FROG?!'), Z('FROG decodes to COLD, Yoga.')],
    choices: [{ id: 'au', label: 'Fly to Australia', to: 'au', pic: SPR('kangaroo'), points: 'brain' }],
    azaleaTip: 'Start by going down. The Roomba is in the bottom right corner.',
  },
  jp: {
    id: 'jp', caseNo: 4, title: 'Japan', bg: 'tokyo', props: ['lm_torii', 'lm_sushi'], cast: ['yoga', 'azalea', 'cousin'],
    intro: [N('The plane landed in Tokyo on Christmas Eve. The city was glowing with lights.'), N("The Grinch's nice cousin was eating sushi."), L('cousin', 'Oh! Hello! Would you like some? I share everything!'), Z('Way too nice. Suspicious.')],
    tasks: [
      { id: 'jp-cousin', kind: 'talk', label: 'Interview the cousin', detail: 'Tap questions in the bubble', talk: { who: 'cousin', questions: [
        { q: 'Where were you on the night the boots went missing?', key: true, a: [L('cousin', 'I was baking cookies for my neighbors all night. I saw a red glow zoom past the window!')] },
        { q: 'Why are you so nice?', a: [L('cousin', 'Being nice is my favorite thing! Want a cookie?'), Y('YES.')] },
      ] } },
      { id: 'jp-clock', kind: 'puzzle', puzzle: 'jp-clock', label: "What time is it for Santa?", detail: 'Move the hands on the clock' },
      { id: 'jp-video', kind: 'video', setByTeacher: true, label: 'Movie break', detail: 'Watch the video your teacher picked' },
      ring('jp'),
    ],
    outro: [],
    choices: [
      { id: 'au', label: 'The kangaroo stamp', to: 'au', pic: SPR('kangaroo'), points: 'bork' },
      { id: 'nz', label: 'The sheep postcard', to: 'nz', pic: SPR('sheep'), points: 'brain' },
    ],
    azaleaTip: 'Count 4 hours from 7:30.',
  },
  za: {
    id: 'za', caseNo: 4, title: 'South Africa', bg: 'beach', props: ['lm_beachumbrella'], cast: ['yoga', 'azalea', 'penguin'],
    intro: [N('The plane landed on a beach full of penguins. Penguins! On a beach!'), N('Yoga was confused.'), Z('These penguins came from somewhere much colder.')],
    tasks: [
      { id: 'za-penguins', kind: 'puzzle', puzzle: 'za-penguins', label: 'The penguin padlock', detail: 'Count each group of penguins' },
      { id: 'za-math', kind: 'questions', count: 15, setByTeacher: true, label: 'Beach math', detail: 'Answer 15 math questions' },
      ring('za'),
    ],
    outro: [],
    choices: [
      { id: 'nz', label: 'The sheep postcard', to: 'nz', pic: SPR('sheep'), points: 'brain' },
      { id: 'ar', label: 'The tango music', to: 'ar', pic: SPR('lm_lantern'), points: 'bork' },
    ],
    azaleaTip: 'Count each group, starting on the left.',
  },
  br: {
    id: 'br', caseNo: 5, title: 'Brazil', bg: 'jungle', props: ['lm_palm'], cast: ['yoga', 'azalea', 'toucan'],
    intro: [N('The plane landed in the Amazon rainforest. It was hot, wet and very green.'), N("A toucan landed on Yoga's head.")],
    tasks: [
      { id: 'br-spot', kind: 'puzzle', puzzle: 'br-spot', label: 'Spot the difference', detail: 'Before and after the boot taker flew over' },
      { id: 'br-task', kind: 'questions', count: 15, setByTeacher: true, label: 'Rainforest task', detail: 'Answer 15 questions' },
      { id: 'br-toucan', kind: 'puzzle', puzzle: 'br-toucan', label: "The toucan's snack quiz", detail: 'Any answers work', gives: tapeGoggles, after: [L('toucan', 'Excellent snacking. Take these. I found them in a tree.')] },
    ],
    outro: [], choices: toAq('Follow the frost south', SPR('lm_iceberg')),
    azaleaTip: 'Look up high, check the fruit, check the ground.',
  },
  pe: {
    id: 'pe', caseNo: 5, title: 'Peru', bg: 'mountain', props: ['lm_mountain'], cast: ['yoga', 'azalea', 'llama'],
    intro: [N('The plane landed high in the mountains, at an old stone city called Machu Picchu.'), N('A llama stared at them. The llama did not blink.')],
    tasks: [
      { id: 'pe-llama', kind: 'talk', label: 'Interview the llama', detail: 'Tap questions in the bubble', talk: { who: 'llama', questions: [
        { q: 'Did you see the boot taker?', key: true, a: [L('llama', 'Something with a shiny red nose flew by. It made me sneeze. ACHOO. I sneezed my hat off.')] },
        { q: 'Do you like boots?', a: [N('The llama stared. The llama did not blink.')] },
      ] } },
      { id: 'pe-ring', kind: 'puzzle', puzzle: 'ring-pe', label: "Decode the llama's note", detail: 'Drag the Decoder Ring onto the note', gives: tapeGoggles },
    ],
    outro: [], choices: toAq('Follow the frost south', SPR('lm_iceberg')),
    azaleaTip: 'This note needs the ring set to 4.',
  },
  au: {
    id: 'au', caseNo: 5, title: 'Australia', bg: 'outback', props: ['lm_rock'], cast: ['yoga', 'azalea', 'kangaroo'],
    intro: [N('The plane landed in the outback. A kangaroo hopped by. It was wearing big black boots.'), Y('THE BOOTS! EXCUSE ME, MISTER KANGAROO! CAN I SNIFF YOUR FEET?')],
    tasks: [
      { id: 'au-logic', kind: 'puzzle', puzzle: 'au-logic', label: 'Whose boots are whose?', detail: 'Match each pair of boots to its owner', after: [Z("The kangaroo's boots are brown with no buckle. Santa's are black with gold buckles. Not Santa's.")] },
      { id: 'au-rank', kind: 'puzzle', puzzle: 'au-rank', label: 'Say sorry to the kangaroo', detail: 'Rank 5 treats from best to worst', needs: ['au-logic'], gives: tapeGoggles, after: [L('kangaroo', 'No worries, mate. Nobody has ever asked to sniff my feet before. I am flattered. Take these, I found them in my pouch.')] },
    ],
    outro: [], choices: [
      ...toAq('Follow the frost south', SPR('lm_iceberg')),
      { id: 'in', label: 'Ask the kangaroo for a boot try-on', to: 'in', pic: SPR('kangaroo'), points: 'bork', detour: 'dartboard', say: [L('kangaroo', 'Try on MY boots? Only if you can out-hop me!'), N('Yoga tried to out-hop the kangaroo. He hopped so hard he bounced right into the plane. The plane flew all the way back to India.')] },
    ],
    azaleaTip: 'Start with Santa. Bells jingle.',
  },
  nz: {
    id: 'nz', caseNo: 5, title: 'New Zealand', bg: 'hills', props: ['lm_tree'], cast: ['yoga', 'azalea', 'sheep'],
    intro: [N('The plane landed on a hill full of sheep. Thousands of sheep.'), N('Yoga tried to count them and fell asleep.')],
    tasks: [
      { id: 'nz-sheep-find', kind: 'hidden', hidden: 'sheep', label: 'Find the sheep sticker', detail: 'A sheep sticker is hidden on your dashboard' },
      { id: 'nz-task', kind: 'questions', count: 15, setByTeacher: true, label: 'Sheep math', detail: 'Answer 15 questions' },
      { id: 'nz-sheep', kind: 'talk', label: 'Interview the sheep', detail: 'One of them is not just saying baa', gives: tapeGoggles, talk: { who: 'sheep', questions: [
        { q: 'Ask the first sheep', a: [L('sheep', 'Baa.')] },
        { q: 'Ask the second sheep', a: [L('sheep', 'Baa.')] },
        { q: 'Ask the fluffy one', key: true, a: [L('sheep', 'I saw a red glow fly south, toward the ice. Also, take this tape and these goggles. Baa.')] },
      ] } },
    ],
    outro: [], choices: toAq('South, toward the ice', SPR('lm_iceberg')),
    azaleaTip: 'Every sheep says baa, except one.',
  },
  ar: {
    id: 'ar', caseNo: 5, title: 'Argentina', bg: 'wind', props: ['lm_lantern'], cast: ['yoga', 'azalea', 'penguin'],
    intro: [N('The plane landed at the very bottom of South America. Cold wind blew. Penguins waddled past.'), Z('The South Pole is close. Very close.')],
    tasks: [
      { id: 'ar-coords', kind: 'puzzle', puzzle: 'ar-coords', label: 'The coordinate code', detail: 'Visit the points in order' },
      { id: 'ar-map', kind: 'map', label: 'Tap all 7 continents', detail: 'Azalea needs a full map', gives: tapeGoggles, map: { mode: 'continent', targets: ['na', 'sa', 'eu', 'af', 'as', 'oc', 'an'], say: 'Tap all 7 continents.' } },
    ],
    outro: [], choices: toAq('Fly to Antarctica', SPR('lm_iceberg')),
    azaleaTip: 'Go across, then up.',
  },
  aq: {
    id: 'aq', caseNo: 6, title: 'Antarctica', bg: 'ice', props: ['lm_iceberg'], cast: ['yoga', 'azalea', 'penguin'],
    intro: [N('The plane flew south until the whole world was white. Antarctica.'), N('A blizzard hit. Snow was everywhere.'), N("Yoga couldn't see his own paws.")],
    tasks: [
      { id: 'aq-goggles', kind: 'use', label: 'Land in the blizzard', detail: 'Drag the Snow Goggles onto Yoga', use: { item: 'goggles', target: 'Yoga', who: 'yoga', result: [Y('I CAN SEE! I can see... so much snow. And a penguin. Hi, penguin.'), N('The plane landed softly.')] } },
      { id: 'aq-penguins', kind: 'talk', label: 'Interview the penguins', detail: 'Tap questions in the bubble', needs: ['aq-goggles'], talk: { who: 'penguin', questions: [
        { q: 'Did anyone come here?', key: true, a: [L('penguin', 'A reindeer with a glowing nose came here. He said his feet were cold. Then he flew home to warm up.')] },
        { q: 'Are you cold?', a: [L('penguin', 'We are penguins. We are always fine.')] },
      ] } },
      { id: 'aq-photo', kind: 'use', label: 'Fix the photo', detail: 'Drag the Tape onto the Torn Photo', needs: ['aq-goggles'], use: { item: 'tape', target: 'the Torn Photo', prop: ITEM_PIC('torn_photo'), turnsInto: 'fixedphoto', result: [N('The full photo showed a blurry figure with a bright red nose, wearing big black boots.'), Y('...is that a clown? A clown with a night light?')] } },
      { id: 'aq-ecard', kind: 'ecard', label: 'Send some Christmas cheer', detail: 'Make a card in the E-Cards app and save it as a photo or a video for your family or friends', needs: ['aq-penguins'], after: [L('penguin', 'You made a card? For your family? We are not crying. It is just very windy.'), Z('A good detective never forgets the people they love.')] },
      { id: 'aq-master', kind: 'puzzle', puzzle: 'aq-master', label: 'The Master Password', detail: 'The Password Scroll fills in your letters', needs: ['aq-penguins', 'aq-photo'], gives: ['key'] },
    ],
    outro: [Z('Has cold hooves. Home. Glowing nose. Hooves.'), N("Her eyes went wide. Yoga's eyes went wide."), Y('NO WAY.'), N('They jumped in the plane and flew all the way back to the North Pole.')],
    choices: [{ id: 'stable', label: 'Fly home to the North Pole', to: 'stable', pic: DECO('decor_11_star'), points: 'brain' }],
    toy: 'handheld',
    azaleaTip: 'Every daily challenge gives a letter. Missing a letter? Play that day on the calendar.',
  },
  stable: {
    id: 'stable', caseNo: 7, title: 'The Reindeer Stable', bg: 'stable', props: ['lm_hay'], cast: ['yoga', 'azalea'],
    intro: [N('The Reindeer Stable was cozy and warm, with twinkle lights on every stall. Somebody was snoring in the last stall. Very loudly. Like a tuba.')],
    tasks: [
      { id: 'st-key', kind: 'use', label: 'Open the stable', detail: 'Drag the Stable Key onto the door', use: { item: 'key', target: 'the stable door', prop: SPR('lm_barn'), result: [N('Yoga used the Stable Key. The door creaked open.')] } },
      { id: 'st-guess', kind: 'puzzle', puzzle: 'st-guess', label: 'Who did it?', detail: 'Make your guess before the reveal', needs: ['st-key'] },
      { id: 'st-rudolph', kind: 'talk', label: 'Talk to the boot borrower', detail: 'Ask the questions', needs: ['st-guess'], talk: { who: 'rudolph', questions: [
        { q: 'Why did you take them?', a: [L('rudolph', 'My hooves were SO cold. The boots were SO warm.')] },
        { q: 'Where did you go?', a: [L('rudolph', 'All over the world. I left frosty hoofprints everywhere. Sorry.')] },
        { q: "Why didn't you tell anyone?", key: true, a: [L('rudolph', 'I was too embarrassed. And then everyone thought it was Yoga, and I felt even worse.')] },
      ] } },
    ],
    outro: [], choices: [], toy: 'castle',
    azaleaTip: 'Who has hooves? Whose nose glows red? Who was cold?',
  },
};
export const STOP_ORDER: StopId[] = ['np', 'ca', 'us', 'mx', 'gb', 'fr', 'it', 'no', 'eg', 'ke', 'in', 'cn', 'jp', 'za', 'br', 'pe', 'au', 'nz', 'ar', 'aq', 'stable'];

export const REVEAL: Line[] = [
  N('Inside was Rudolph. He was curled up in the hay. And on his hooves were... Santa\'s boots.'),
  Y('Rudolph?!'),
  N("Rudolph's nose blinked on."),
  L('rudolph', "I'm so sorry. My hooves were SO cold. The boots were SO warm. I only meant to borrow them for one night."),
];
export const ENDING: Line[] = [
  N('Santa arrived. He looked at Rudolph. He looked at his boots. Then he laughed a big "HO HO HO!"'),
  L('santa', 'Rudolph, you just had to ask!'),
  N('Santa gave Rudolph four tiny, fuzzy hoof boots of his own.'),
  N('The Head Elf said sorry to Yoga. He peeled the SUSPECT NUMBER ONE sticker off Yoga\'s nose and gave him a new one. It said BEST DETECTIVE DOG.'),
  N('Santa got his boots back. Yoga gave them one last sniff.'), Y('Worth it.'),
  N('Azalea rolled her eyes. Then she smiled.'), Z('Case closed, partner.'),
];
export const ENDING_BORK: Line[] = [N('Then Yoga started a victory dance party. Everyone joined in. Even Santa. Even the Head Elf, who danced with his clipboard.'), Y('BORK BORK BORK!')];
export const ENDING_BRAIN: Line[] = [N('Then Azalea gave a long speech about clues and logic.'), Z('...and that is how deduction works.'), N('Yoga fell asleep during it. He was snoring. He had a sock on his head.')];
export const WRONG_GUESS: Partial<Record<CharId, Line[]>> = {
  gingerbread: [L('gingerbread', 'ME?! THE CROWD GASPS, FOLKS! Look at these tiny feet!')],
  cryptoelf: [L('cryptoelf', 'I told you! I never had any boots! Just BootCoin!')],
  influencer: [L('influencer', 'Bestie, I was LIVE. Ten thousand people saw me.')],
  snowman: [L('snowman', 'I d-d-don\'t have feet! Why does everyone forget?')],
  cousin: [L('cousin', 'Oh no! I was baking cookies! Do you want a cookie?')],
  roomba: [L('roomba', 'BEEP. BOOP. I was cleaning the Great Wall. All of it.')],
};

// ---------------------------------------------------------------- puzzles
const PZ: PuzzleDef[] = [
  { id: 'np-lock', type: 'code', title: 'Open the sock closet', prompt: 'The sock lock shows a candy cane, a window, a snowflake and a sock. Count each one in the closet.', ans: 'yc5yjmaihvge', data: { scene: 'cell', slots: 4, labels: [DECO('trinket_05_candy_cane'), 'window', DECO('trinket_15_snowflake'), DECO('trinket_08_stocking')] },
    hints: ['Count each picture on the lock.', 'There are 3 candy canes.', '3, 1, 5, then count the socks.'] },
  { id: 'bootprint-ca', type: 'choice', title: 'Make a boot print cast', prompt: 'Which outline matches the frosty print? It has two halves.', ans: 'q9alrzbyoonj', data: { shapes: true, options: [{ id: 'dog', label: 'Dog paw' }, { id: 'cat', label: 'Cat paw' }, { id: 'boot', label: 'Boot sole' }, { id: 'hoof', label: 'Split hoof' }] },
    hints: ['Look at the shape, not the size.', 'The print has 2 halves.', 'Reindeer have hooves.'] },
  { id: 'bootprint-us', type: 'choice', title: 'Make a boot print cast', prompt: 'Which outline matches the frosty print? It has two halves.', ans: 'mcsowf1h5wm7j', data: { shapes: true, options: [{ id: 'dog', label: 'Dog paw' }, { id: 'cat', label: 'Cat paw' }, { id: 'boot', label: 'Boot sole' }, { id: 'hoof', label: 'Split hoof' }] },
    hints: ['Look at the shape, not the size.', 'The print has 2 halves.', 'Reindeer have hooves.'] },
  { id: 'us-cams', type: 'spot', title: 'Watch the footage', prompt: 'Two frames from 8:59 and 9:01. Find 5 differences.', data: { scene: 'cams', a: '8:59 p.m.', b: '9:01 p.m.' }, hints: ['Look at the window.', 'Look at the sky.', 'Look at the roof.'] },
  { id: 'gb-clock', type: 'clock', title: 'When did they land?', prompt: 'The boot taker left at 2:15 and flew for 3 hours. When did they land? Move the hands.', ans: '1nop3bia82pxw', data: { start: [2, 15] },
    hints: ['Count one hour at a time.', '3:15, 4:15...', 'One more hour.'] },
  { id: 'gb-ring', type: 'ring', title: 'The cipher wheel', prompt: 'The landing hour sets the wheel to 5. Move each letter of the note back 5 places.', ans: '15we6hg5fw5ck', data: { shift: 5, note: 'BFWR' },
    hints: ['Turn the ring to the landing hour.', 'B goes back 5 to W.', 'The word is about temperature.'] },
  { id: 'fr-match', type: 'pairs', title: 'French match', prompt: 'Match each picture to its French word. Tap a word to hear it.', data: { pairs: [
    { word: 'le croissant', say: 'le croissant', pic: ITEM_PIC('croissant'), en: 'croissant' }, { word: 'le chien', say: 'le chien', pic: SPR('yoga'), en: 'dog' },
    { word: 'le chat', say: 'le chat', pic: SPR('azalea'), en: 'cat' }, { word: 'la neige', say: 'la neige', pic: DECO('trinket_15_snowflake'), en: 'snow' }] },
    hints: ['Tap a word to hear it.', '"Chien" sounds like "shee-en."', 'Neige is cold and white.'] },
  { id: 'fr-listen', type: 'choice', title: 'Tap the word you hear', prompt: 'Listen to the French word. Which picture is it?', ans: '1g446dj1pzjcw7', data: { audio: 'la botte', fr: true, options: [{ id: 'boot', label: 'A boot', pic: SPR('lm_boots') }, { id: 'cat', label: 'A cat', pic: SPR('azalea') }, { id: 'snow', label: 'Snow', pic: DECO('trinket_15_snowflake') }] },
    hints: ['Listen again.', "It's something you wear.", 'Santa lost two of them.'] },
  { id: 'fr-greet', type: 'choice', title: 'Say hello', prompt: 'The Elf is waving. Pick the right greeting to start the interview.', ans: '1sjjzvgwcayew', data: { fr: true, pic: SPR('cryptoelf'), options: [{ id: 'bonjour', label: 'Bonjour!', say: 'Bonjour!' }, { id: 'aurevoir', label: 'Au revoir!', say: 'Au revoir!' }, { id: 'merci', label: 'Merci!', say: 'Merci!' }] },
    hints: ["He's saying hello.", 'Au revoir means goodbye.', 'Bon-jour!'] },
  { id: 'fr-paw', type: 'cipher', title: "The Elf's phone", prompt: "The Elf's phone shows 4 paw-print symbols. Use the key to read them.", ans: '16ifsjn16z244z', data: { key: 'paw', code: ['paw', 'bone', 'fish', 'mouse'] },
    hints: ['Use the key.', 'Paw = S.', 'S, A, F...'] },
  { id: 'it-pizza', type: 'code', title: 'The pizza code', prompt: 'Count the toppings! The lock shows olives, peppers, mushrooms and basil, in that order.', ans: '1pesliaxfgrls', data: { scene: 'pizza', slots: 4, labels: ['olive', 'pepper', 'mushroom', 'basil'] },
    hints: ['Count each topping.', '2 olives first.', '2, 4, 1...'] },
  { id: 'no-logic', type: 'logic', title: 'Who sleeps where?', prompt: 'Three reindeer, three stalls. Comet is in stall 3. Dasher is not in stall 2.', ans: 'ukt19u18s4zfy', data: { items: [{ id: 'dasher', label: 'Dasher', pic: SPR('reindeer') }, { id: 'prancer', label: 'Prancer', pic: SPR('reindeer') }, { id: 'comet', label: 'Comet', pic: SPR('reindeer') }], slots: [{ id: 's1', label: 'Stall 1' }, { id: 's2', label: 'Stall 2' }, { id: 's3', label: 'Stall 3' }], clues: ['Comet is in stall 3.', 'Dasher is not in stall 2.'] },
    hints: ['Place Comet first.', "Dasher can't be in 2 or 3.", 'Prancer gets the last stall.'] },
  { id: 'no-plot', type: 'coords', title: 'Plot the hoofprints', prompt: 'Fresh hoofprints sit at (2, 1), (3, 2) and (4, 3). Tap each point on the grid, then pick the way the line points.', ans: 'llyrv11hyjuyp', data: { size: 6, points: [[2, 1], [3, 2], [4, 3]], then: 'direction', options: [{ id: 'north', label: 'North' }, { id: 'south', label: 'South' }, { id: 'east', label: 'East, toward Asia' }, { id: 'west', label: 'West' }] },
    hints: ['x goes across first.', 'Join the dots.', 'Which way does the line point?'] },
  { id: 'eg-hiero', type: 'cipher', title: 'Hieroglyphs', prompt: 'The wall shows 8 symbols and their letters. Four symbols are carved fresh. What do they say?', ans: '1efihe9rgwe8p', data: { key: 'hiero', code: ['eye', 'owl', 'owl', 'snake'] },
    hints: ['Use the key.', 'Eye = H.', 'Two owls in the middle.'] },
  { id: 'ring-eg', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: 'cmj7o2a6gyem', needsItem: 'ring', data: { shift: 3, note: 'FROG' }, hints: ['Drag the ring onto the note, then use the wheel.', 'F goes back 3 to C.', 'It is the opposite of hot.'] },
  { id: 'ring-ke', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: 'w1j3bt16z40d9', needsItem: 'ring', data: { shift: 3, note: 'ZDUP' }, hints: ['Drag the ring onto the note, then use the wheel.', 'Z goes back 3 to W.', 'It is the opposite of cold.'] },
  { id: 'ring-in', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: '15i0x1c91o6w', needsItem: 'ring', data: { shift: 3, note: 'VDIH' }, hints: ['Drag the ring onto the note, then use the wheel.', 'V goes back 3 to S.', 'It means not in danger.'] },
  { id: 'ring-cn', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: 'dg9h4p1y0a9sx', needsItem: 'ring', data: { shift: 3, note: 'FROG' }, hints: ['Drag the ring onto the note, then use the wheel.', 'F goes back 3 to C.', 'It is the opposite of hot.'] },
  { id: 'ring-jp', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: 'xlrunv1d45wkb', needsItem: 'ring', data: { shift: 3, note: 'ZDUP' }, hints: ['Drag the ring onto the note, then use the wheel.', 'Z goes back 3 to W.', 'It is the opposite of cold.'] },
  { id: 'ring-za', type: 'ring', title: "The boot taker's note", prompt: 'Set the Decoder Ring to 3 and move each letter back 3 places.', ans: 'twnzlm1hjg2ni', needsItem: 'ring', data: { shift: 3, note: 'VDIH' }, hints: ['Drag the ring onto the note, then use the wheel.', 'V goes back 3 to S.', 'It means not in danger.'] },
  { id: 'ring-pe', type: 'ring', title: "The llama's note", prompt: 'This note needs the Decoder Ring set to 4. Move each letter back 4 places.', ans: '6yjybb4vuqpz', needsItem: 'ring', data: { shift: 4, note: 'GSPH' }, hints: ['Set the ring to 4.', 'G goes back to C.', "It's the opposite of hot."] },
  { id: 'in-backward', type: 'backward', title: 'The backward message', prompt: 'A voice message plays as gibberish. Try the buttons, then pick the matching picture.', ans: '1608m27syhc9j', data: { phrase: 'Follow the red light.', options: [{ id: 'redlight', label: 'A red light', pic: SPR('lm_lantern') }, { id: 'snowman', label: 'A snowman', pic: SPR('snowman') }, { id: 'boot', label: 'A boot', pic: SPR('lm_boots') }] },
    hints: ['Try the buttons under the message.', 'Play it backward.', "It's a color and a light."] },
  { id: 'cn-maze', type: 'maze', title: 'The Great Wall maze', prompt: 'Guide Yoga along the wall to reach the Roomba.', data: { grid: ['S.#....', '.##.##.', '...#...', '##.#.#.', '.....#.', '.###.##', '...#..R'] },
    hints: ['Start by going down.', 'Look for the gap near the middle.', 'The Roomba is in the bottom right corner.'] },
  { id: 'jp-clock', type: 'clock', title: "Santa's flight", prompt: 'Santa left at 7:30 p.m. and has been flying for 4 hours. What time is it? Move the hands.', ans: 'u3t6hsri5o9', data: { start: [7, 30] },
    hints: ['Count 4 hours.', '8:30, 9:30...', "It's almost midnight."] },
  { id: 'za-penguins', type: 'code', title: 'The penguin padlock', prompt: 'Three groups of penguins. Count each group, left to right.', ans: '1dr318yx8t7s8', data: { scene: 'penguins', slots: 3, groups: [3, 5, 2] },
    hints: ['Count each group.', 'Start on the left.', '3 and 5...'] },
  { id: 'br-spot', type: 'spot', title: 'Jungle spot the difference', prompt: 'Before and after the boot taker flew over. Find 5 differences.', data: { scene: 'jungle', a: 'Before', b: 'After' }, hints: ['Look up high.', 'Check the fruit.', 'Check the ground.'] },
  { id: 'br-toucan', type: 'silly', title: "The toucan's snack quiz", prompt: "The toucan won't move until Yoga answers 5 snack questions. Any answers work.", data: { mode: 'thisorthat', questions: [['Mango', 'Banana'], ['Pancake', 'Waffle'], ['Cocoa', 'Juice'], ['Cookie', 'Cake'], ['Pizza', 'Tacos']] }, hints: ['Any answer works.', 'Pick your favorite.', 'Yoga would pick both.'] },
  { id: 'au-logic', type: 'logic', title: 'Whose boots are whose?', prompt: "Santa's boots are black. The kangaroo's boots have no buckles. The elf's boots jingle.", ans: '1sjavqyoxybr0', data: { items: [{ id: 'red', label: 'Red with bells' }, { id: 'black', label: 'Black with gold buckles' }, { id: 'brown', label: 'Brown, no buckles' }], slots: [{ id: 'kangaroo', label: 'Kangaroo', pic: SPR('kangaroo') }, { id: 'elf', label: 'Elf', pic: SPR('elf') }, { id: 'santa', label: 'Santa', pic: SPR('santa') }], clues: ["Santa's boots are black.", "The kangaroo's boots have no buckles.", "The elf's boots jingle."] },
    hints: ['Start with Santa.', 'Which boots have no buckles?', 'Bells jingle.'] },
  { id: 'au-rank', type: 'silly', title: 'Rank the treats', prompt: 'Rank 5 Christmas treats from best to worst. Any order works.', data: { mode: 'rank', items: ['Candy cane', 'Gingerbread', 'Hot cocoa', 'Cookies', 'Fruitcake'], yoga: 'Yoga always puts fruitcake last.' }, hints: ['Any order works.', 'Tap them from best to worst.', 'Yoga says fruitcake goes last.'] },
  { id: 'ar-coords', type: 'code', title: 'The coordinate code', prompt: 'Four points each show a number. Visit them in the order (2, 3), (1, 4), (5, 5), (3, 2).', ans: 'vq6jf115gb401', data: { scene: 'coords', slots: 4, points: [[1, 4, 7], [3, 2, 2], [5, 5, 9], [2, 3, 4]], order: [[2, 3], [1, 4], [5, 5], [3, 2]] },
    hints: ['Go across, then up.', '(2, 3) shows 4.', '4, 7...'] },
  { id: 'aq-master', type: 'master', title: 'The Master Password', prompt: 'A frozen lock with 21 letter spaces. Your Password Scroll fills in every letter you have earned.', ans: '1lz0xsv16bxlz', data: { words: [3, 5, 3, 4, 6] },
    hints: ['Fill in the letters you have.', 'The last word is about feet.', 'Reindeer have them.'] },
  { id: 'st-guess', type: 'guess', title: 'Who did it?', prompt: 'Before the reveal, pick who took the boots.', hints: ['Who has hooves?', 'Whose nose glows red?', 'Who was cold?'] },
  // ---- dailies
  { id: 'd1208', type: 'unscramble', title: 'The scrambled note', prompt: 'Unscramble 3 words. Each one has a picture clue.', ans: 'jq9wvmuainkc', data: { words: [{ s: 'TOOB', pic: SPR('lm_boots') }, { s: 'WONS', pic: DECO('trinket_15_snowflake') }, { s: 'DER', pic: DECO('trinket_01_red_bauble') }] },
    hints: ['Look at the picture.', 'BOOT starts with B.', 'The last word is a color.'] },
  { id: 'd1209', type: 'code', title: 'The sock drawer lock', prompt: 'Count the socks by color: red, then green, then striped.', ans: '5rw3qy1bq4ias', data: { scene: 'socks', slots: 3, labels: ['red', 'green', 'striped'] },
    hints: ['Count by color.', '4 red socks.', '4, 2...'] },
  { id: 'd1210', type: 'code', title: 'The cookie math', prompt: 'Santa left 3 plates with 4 cookies each. Yoga ate 5. How many are left?', ans: 'i95qvm79ihwg', data: { scene: 'cookies', slots: 1 },
    hints: ['Count all the cookies first.', 'There were 12.', '12 take away 5.'] },
  { id: 'd1211', type: 'lights', title: 'Lights out on the tree', prompt: 'Tapping a light flips it and the lights next to it. Turn all 9 lights on.', data: { n: 3 }, hints: ['Corners touch fewer lights.', 'Try the corners first.', 'Then tap the middle.'] },
  { id: 'd1212', type: 'pipes', title: 'The cocoa pipes', prompt: 'Turn the pipes to connect the cocoa pot to Azalea\'s mug.', data: { solved: ['h', 'ld', 'x1', 'x2', 'v', 'x3', 'x4', 'ur', 'h'] },
    hints: ['Start at the pot.', 'The path goes right, then down.', 'The last pipe points at the mug.'] },
  { id: 'd1213', type: 'memory', title: 'The memory cards', prompt: 'Find all 4 pairs.', warmup: 'character', data: { faces: [SPR('lm_boots'), DECO('decor_09_bell'), DECO('decor_11_star'), SPR('lm_tree')] },
    hints: ['Remember where each picture was.', 'Flip one you know.', 'The last pair is easy.'] },
  { id: 'd1214', type: 'logic', title: 'The reindeer argument', prompt: 'Comet is in stall 3. Dasher is not in stall 2.', ans: '4hzdpawds1tw', data: { items: [{ id: 'comet', label: 'Comet', pic: SPR('reindeer') }, { id: 'dasher', label: 'Dasher', pic: SPR('reindeer') }, { id: 'prancer', label: 'Prancer', pic: SPR('reindeer') }], slots: [{ id: 's1', label: 'Stall 1' }, { id: 's2', label: 'Stall 2' }, { id: 's3', label: 'Stall 3' }], clues: ['Comet is in stall 3.', 'Dasher is not in stall 2.'] },
    hints: ['Place Comet first.', "Dasher can't be in 2.", 'Prancer gets the last stall.'] },
  { id: 'd1215', type: 'simon', title: 'The Agency alarm', prompt: 'Watch the bells flash, then tap them in the same order.', data: { seq: ['red', 'green', 'red', 'gold'] }, hints: ['Watch first.', 'It starts with red.', 'Red comes twice.'] },
  { id: 'd1216', type: 'nonogram', title: 'The snow picture', prompt: 'Fill in squares to match the numbers for each row and column.', data: { rows: [[2], [2], [2], [4], [5]], cols: [[1], [5], [5], [2], [2]], name: 'a boot' },
    hints: ['The bottom row is all 5.', 'Columns 2 and 3 are full.', "It's something you wear."] },
  { id: 'd1217', type: 'sliding', title: 'The sleigh traffic jam', prompt: 'Slide the presents to free the sleigh. Put the tiles in order, 1 to 8.', warmup: 'tot1217', data: { start: [1, 3, 0, 4, 2, 5, 7, 8, 6] },
    hints: ['Find the empty space.', 'Slide the 3 first.', 'Then slide the 2 up.'] },
  { id: 'd1218', type: 'cipher', title: 'Paw prints in the snow', prompt: 'A message is stamped in the snow in paw prints. Use the key.', ans: '1wznwbgp83380', data: { key: 'paw', code: ['ball', 'bone', 'yarn', 'bell'] },
    hints: ['Use the key.', 'Ball = W.', 'W, A, R...'] },
  { id: 'd1219', type: 'coords', title: 'Hoofprints on the grid', prompt: 'Plot (1, 1), (2, 2) and (3, 3). Then tap where the line points next. A present is hidden there.', ans: '88lk7w1enqj1m', data: { size: 6, points: [[1, 1], [2, 2], [3, 3]], then: 'next' },
    hints: ['Each point goes up 1 and across 1.', 'What comes after (3, 3)?', '(4, 4).'] },
  { id: 'd1220', type: 'spot', title: 'Workshop spot the difference', prompt: "Somebody snuck into Santa's workshop. Find 5 changes.", data: { scene: 'workshop', a: 'Before', b: 'After' }, hints: ['Check the shelves.', 'Look at the floor.', 'Look at the clock.'] },
  { id: 'd1221', type: 'choice', title: 'The gift scale', prompt: '2 small gifts weigh the same as 1 big gift. How many small gifts balance 3 big gifts?', ans: 'st83f11xnh381', warmup: 'rank1221', data: { scene: 'scale', options: [{ id: '3', label: '3' }, { id: '4', label: '4' }, { id: '5', label: '5' }, { id: '6', label: '6' }] },
    hints: ['Each big gift is 2 small ones.', '2 + 2 + 2.', '6.'] },
  { id: 'd1222', type: 'choice', title: "Yoga's nap", prompt: 'Yoga fell asleep at 1:00 and woke up at 4:00. How long did he nap?', ans: '1lj7b0r3thgj', data: { clocks: [[1, 0], [4, 0]], options: [{ id: '2', label: '2 hours' }, { id: '3', label: '3 hours' }, { id: '4', label: '4 hours' }, { id: '5', label: '5 hours' }] },
    hints: ['Count from 1 to 4.', '2:00, 3:00...', '3 hours.'] },
  { id: 'd1223', type: 'jigsaw', title: 'The mystery envelope', prompt: 'Put the 9 pieces back together.', data: { img: '/heist/scenes/jigsaw.png' }, hints: ['Start with the corners.', 'The sky goes at the top.', 'The red glow crosses the middle.'] },
  { id: 'd1224', type: 'maplisten', title: "Santa's radar", prompt: "Santa's radar reads 4 continents in order. Tap them on the map.", data: { targets: ['na', 'eu', 'af', 'as'] }, hints: ['Listen again.', 'Start in North America.', 'Then the one with France.'] },
  { id: 'd1226', type: 'choice', title: 'Boxing Day boxes', prompt: 'The boxes say 2, 4, 6, and then what?', ans: '7p3i0i89utfg', data: { boxes: ['2', '4', '6', '?'], options: [{ id: '7', label: '7' }, { id: '8', label: '8' }, { id: '9', label: '9' }] },
    hints: ['How much does it grow each time?', 'Add 2.', '6 + 2.'] },
  { id: 'd1227', type: 'wordsearch', title: 'The word search', prompt: 'Find BOOT, HOOF, RED and COLD. Tap the first letter, then the last letter.', data: { grid: ['BCRAW', 'OOESN', 'OLDYP', 'TDMIG', 'HOOFK'], words: [{ w: 'BOOT', pic: SPR('lm_boots') }, { w: 'HOOF', pic: SPR('lm_hoofprint') }, { w: 'RED', pic: DECO('trinket_01_red_bauble') }, { w: 'COLD', pic: DECO('trinket_15_snowflake') }] },
    hints: ['Some words go down.', 'BOOT starts at the top left.', 'HOOF is on the bottom row.'] },
  { id: 'd1228', type: 'match3', title: 'Snowball party', prompt: 'Swap two pieces next to each other to make a row of 3. Clear 10 snowballs.', warmup: 'tot1228', data: { goal: 10 }, hints: ['Look for two snowballs in a row.', 'Swap one next to them.', 'Combos count extra.'] },
  { id: 'd1229', type: 'ice', title: 'The ice maze', prompt: 'Yoga slides on his belly until he bonks into a wall. Boing! Get him to the exit.', data: { grid: ['S.....', '......', '.....#', '..#...', '.....#', '...#.E'] },
    hints: ['Sliding stops at walls.', 'Go down first.', 'Use the wall in the bottom row.'] },
  { id: 'd1230', type: 'tiles', title: 'Thank you tiles', prompt: 'Build a thank you for Azalea from the word tiles. Tap a tile to hear it.', ans: '1oki8wei3gd42', data: { tiles: ['snow', 'Azalea!', 'Thank', 'dog', 'you,'] },
    hints: ['Start with Thank.', 'Who helped Yoga?', 'Three tiles.'] },
  { id: 'd1231', type: 'choice', title: 'The countdown', prompt: "It's 11:50. How many minutes until midnight?", ans: '16lts4j16yi5lf', data: { clocks: [[11, 50]], options: [{ id: '5', label: '5 minutes' }, { id: '10', label: '10 minutes' }, { id: '15', label: '15 minutes' }, { id: '50', label: '50 minutes' }] },
    hints: ['Midnight is 12:00.', 'Count by fives.', '11:55, 12:00.'] },
  { id: 'd0101', type: 'choice', title: 'The party popper', prompt: 'The party is 3 days after January 1. What is the date?', ans: 'ub05401joeyqc', warmup: 'rank0101', data: { calendar: true, options: [{ id: 'jan3', label: 'January 3' }, { id: 'jan4', label: 'January 4' }, { id: 'jan5', label: 'January 5' }] },
    hints: ['Count on the calendar.', 'Jan 2, Jan 3...', 'One more day.'] },
  { id: 'd0102', type: 'nonogram', title: "Rudolph's thank you", prompt: 'Fill in squares to match the numbers for each row and column.', data: { rows: [[1, 1], [5], [5], [3], [1]], cols: [[2], [4], [4], [4], [2]], name: 'a heart from Rudolph' },
    hints: ['The middle rows are full.', 'The bottom has 1 square.', "It's a shape that means love."] },
  { id: 'd0103', type: 'symmetry', title: 'The perfect snowflake', prompt: 'Copy the pattern onto the right half, like a mirror.', data: { half: ['...#', '.#.#', '..##', '####', '..##', '.#.#', '...#'] },
    hints: ['The middle column stays.', 'Copy from the middle out.', 'The left edge matches the right edge.'] },
  { id: 'd0104', type: 'recap', title: 'The trophy room quiz', prompt: '4 picture questions about the whole case.', ans: 'pxxl721kso2gq', data: { questions: [
    { q: 'Who took the boots?', options: [{ id: 'rudolph', label: 'Rudolph', pic: SPR('rudolph') }, { id: 'snowman', label: 'The Snowman', pic: SPR('snowman') }, { id: 'roomba', label: "Santa's Roomba", pic: SPR('roomba') }] },
    { q: 'Why did he take them?', options: [{ id: 'cold', label: 'His feet were cold', pic: DECO('trinket_15_snowflake') }, { id: 'sell', label: 'To sell them', pic: DECO('trinket_03_gold_bauble') }, { id: 'dance', label: 'To dance', pic: DECO('decor_09_bell') }] },
    { q: 'Which city has Big Ben?', options: [{ id: 'paris', label: 'Paris', pic: SPR('lm_eiffel') }, { id: 'london', label: 'London', pic: SPR('lm_bigben') }, { id: 'tokyo', label: 'Tokyo', pic: SPR('lm_torii') }] },
    { q: 'What is the capital of Canada?', options: [{ id: 'toronto', label: 'Toronto', pic: FLAG('ca') }, { id: 'ottawa', label: 'Ottawa', pic: FLAG('ca') }, { id: 'vancouver', label: 'Vancouver', pic: FLAG('ca') }] },
  ] }, hints: ['Think back to the stable.', 'Big Ben was your stop in the UK.', 'The capital of Canada was on the postcard.'] },
];
export const PUZZLES: Record<string, PuzzleDef> = Object.fromEntries(PZ.map((p) => [p.id, p]));

// Silly warm-ups and quizzes (no wrong answers)
export const WARMUPS: Record<string, { title: string; mode: 'personality' | 'thisorthat' | 'rank'; questions?: string[][]; items?: string[]; yoga?: string }> = {
  character: { title: 'Which Christmas character are you?', mode: 'personality', questions: [
    ['Favorite snack?', 'Cookies', 'A bone', 'Fish', 'Candy', 'A snow cone'],
    ['Best place?', 'The workshop', 'The doghouse', 'A library', 'A toy shop', 'A snowy hill'],
    ['Pick a superpower', 'A flying sleigh', 'Super sniff', 'Super brain', 'Super-fast building', 'Never melting'],
    ['Pick a sound', 'Ho ho ho', 'Bork', 'Purr', 'Jingle', 'Crunch'],
    ['Pick a color', 'Red', 'Brown', 'Gray', 'Green', 'White'],
  ] },
  tot1217: { title: 'This or that', mode: 'thisorthat', questions: [['Snowball party', 'Snow angels'], ['Cocoa', 'Cider'], ['Sled', 'Skates']] },
  rank1221: { title: 'Rank the treats', mode: 'rank', items: ['Candy cane', 'Gingerbread', 'Hot cocoa', 'Cookies', 'Fruitcake'], yoga: 'Yoga always puts fruitcake last.' },
  tot1228: { title: 'This or that', mode: 'thisorthat', questions: [['Yoga', 'Azalea'], ['Candy cane', 'Cookie'], ['Snow', 'Sun']] },
  rank0101: { title: "Yoga's New Year's resolutions", mode: 'rank', items: ['Sniff fewer boots', 'Eat more snacks', 'Nap less', 'Learn French', 'Be a detective forever'], yoga: 'Yoga ranked "Eat more snacks" first. Obviously.' },
};
export const PERSONALITY_RESULTS = ['Santa', 'Yoga', 'Azalea', 'an elf', 'a snowman'];

// Cipher keys
export const PAW_KEY: { sym: string; letter: string }[] = [
  { sym: 'paw', letter: 'S' }, { sym: 'bone', letter: 'A' }, { sym: 'fish', letter: 'F' }, { sym: 'mouse', letter: 'E' },
  { sym: 'ball', letter: 'W' }, { sym: 'yarn', letter: 'R' }, { sym: 'bell', letter: 'M' }, { sym: 'star', letter: 'O' },
];
export const HIERO_KEY: { sym: string; letter: string }[] = [
  { sym: 'eye', letter: 'H' }, { sym: 'owl', letter: 'O' }, { sym: 'snake', letter: 'F' }, { sym: 'feather', letter: 'A' },
  { sym: 'ankh', letter: 'W' }, { sym: 'reed', letter: 'R' }, { sym: 'lion', letter: 'M' }, { sym: 'water', letter: 'C' },
];

// ---------------------------------------------------------------- dailies (Yoga's Case Diary), Dec 8 to Jan 4
const D = (date: string, title: string, story: string[], puzzle: string, letter: number | undefined, helper: Daily['helper'], bonus?: Daily['bonus']): Daily =>
  ({ date, title, story: story.map((t) => N(t)), puzzle, letter, helper, bonus });
export const DAILIES: Daily[] = [
  D('2026-12-08', 'The scrambled note', ['Azalea found a note under the Agency door. Somebody had scrambled the words.'], 'd1208', 8, 'hints2'),
  D('2026-12-09', 'The sock drawer', ['Yoga\'s sock drawer had a lock on it. Yoga did not remember locking it.'], 'd1209', 10, 'clue'),
  D('2026-12-10', 'The cookie plates', ['Santa left a plate of cookies for the detectives. Yoga ate some. Okay, a lot.'], 'd1210', 14, 'pass'),
  D('2026-12-11', 'Lights out on the tree', ["The Agency's Christmas tree went dark. Azalea needs the lights back on."], 'd1211', 15, 'freeze'),
  D('2026-12-12', 'The cocoa pipes', ['The hot cocoa machine broke. Azalea cannot think without cocoa.'], 'd1212', 2, 'hints2'),
  D('2026-12-13', 'The memory cards', ['The elves dropped their memory cards everywhere.'], 'd1213', 9, 'clue'),
  D('2026-12-14', 'The reindeer argument', ['Three reindeer argued about who sleeps where. Yoga tried to help. It got worse.'], 'd1214', 7, 'pass'),
  D('2026-12-15', 'The Agency alarm', ['The Agency alarm went off. It only stops if you repeat its song.'], 'd1215', 9, 'freeze'),
  D('2026-12-16', 'The snow picture', ['Azalea found a grid of squares in the snow. Filling them in makes a picture.'], 'd1216', 15, 'hints2'),
  D('2026-12-17', 'The sleigh traffic jam', ['The delivery sleigh got stuck in a traffic jam of presents.'], 'd1217', 8, 'clue'),
  D('2026-12-18', 'Paw prints in the snow', ['A message was stamped in the snow in paw prints.'], 'd1218', 16, 'pass'),
  D('2026-12-19', 'Hoofprints on the grid', ["Hoofprints showed up on Azalea's map grid overnight."], 'd1219', 10, 'freeze'),
  D('2026-12-20', 'The workshop photos', ["Somebody snuck into Santa's workshop. The before and after photos don't match."], 'd1220', 13, 'hints2'),
  D('2026-12-21', 'The gift scale', ['The gift scale in the workshop needed balancing.'], 'd1221', 14, 'clue'),
  D('2026-12-22', "Yoga's nap", ['Yoga took a nap on the job. Azalea timed him.'], 'd1222', 15, 'pass'),
  D('2026-12-23', 'The mystery envelope', ['Azalea opened a mystery envelope. A puzzle fell out in pieces.'], 'd1223', 11, 'freeze'),
  D('2026-12-24', "Santa's radar", ["It's Christmas Eve! Santa's radar needs help tracking his route."], 'd1224', 15, 'hints2'),
  { date: '2026-12-25', title: 'Merry Christmas!', story: [N('Merry Christmas! Even detectives take a day off.')], free: true },
  D('2026-12-26', 'Boxing Day', ["It's Boxing Day, and the Agency is full of boxes. They must be opened in order."], 'd1226', 20, 'clue'),
  D('2026-12-27', 'The word search', ['Azalea hid clue words in a grid to keep Yoga busy.'], 'd1227', 11, 'pass'),
  D('2026-12-28', 'Snowball party', ['It snowed inside the Agency. Nobody knows how. Yoga says it was not him. Help stack the snowballs into rows.'], 'd1228', 15, 'freeze'),
  D('2026-12-29', 'The ice maze', ['The Agency floor froze into ice. Yoga keeps sliding.'], 'd1229', 13, 'hints2'),
  D('2026-12-30', 'Thank you tiles', ['The case is almost closed, and Yoga wants to say thank you.'], 'd1230', undefined, 'clue', 'spin'),
  D('2026-12-31', "New Year's Eve", ["It's New Year's Eve, and the whole North Pole is counting down."], 'd1231', undefined, 'pass', 'spin'),
  D('2027-01-01', 'The party popper', ['Azalea hid a party popper in the calendar.'], 'd0101', undefined, 'hints2', 'spin'),
  D('2027-01-02', "Rudolph's thank you", ['Rudolph sent the detectives a thank-you puzzle.'], 'd0102', undefined, 'clue', 'spin'),
  D('2027-01-03', 'Snow day', ["It's a snow day. Azalea is building a perfect snowflake, but she only finished half."], 'd0103', undefined, 'hints2', 'spin'),
  D('2027-01-04', 'The trophy room', ["It's the last day. The detectives open their trophy room."], 'd0104', undefined, undefined, 'badge'),
];
export const dailyFor = (date: string) => DAILIES.find((d) => d.date === date);
export const LETTER_DAYS = DAILIES.filter((d) => d.letter !== undefined).map((d) => d.date);
export const PLAYABLE_DAILIES = DAILIES.filter((d) => !d.free).length; // 27

export const HELPER_TEXT: Record<NonNullable<Daily['helper']>, string> = {
  hints2: '2 hint tokens', clue: 'a bonus clue (your next hint is free)', pass: 'a Puzzle Pass (skips one puzzle, never an assignment)', freeze: 'a streak freeze',
};

export const CHESTS: { at: number; prize: string; toy?: ToyId; hints?: number; sticker?: string; reward?: boolean }[] = [
  { at: 5, prize: 'A lost toy and 2 hint tokens', toy: 'gift', hints: 2 },
  { at: 10, prize: 'A lost toy and a case-board sticker', toy: 'rocket', sticker: 'star' },
  { at: 15, prize: 'A sticker and 3 hint tokens', sticker: 'globe', hints: 3 },
  { at: 20, prize: 'A lost toy and a sticker', toy: 'redrocket', sticker: 'candle' },
  { at: 27, prize: 'Your teacher\'s reward', sticker: 'bell', reward: true },
];

// ---------------------------------------------------------------- side quests
export const WEEKS = [
  { id: 'w1', from: '2026-12-08', to: '2026-12-14', label: 'Dec 8 to 14' },
  { id: 'w2', from: '2026-12-15', to: '2026-12-21', label: 'Dec 15 to 21' },
  { id: 'w3', from: '2026-12-22', to: '2026-12-28', label: 'Dec 22 to 28' },
  { id: 'w4', from: '2026-12-29', to: '2027-01-04', label: 'Dec 29 to Jan 4' },
];
export const ERRANDS: Errand[] = [
  { id: 'brain', title: 'Brain Fuel', line: 'My Sniff-o-Meter is hungry for math.', detail: '50 math questions this week', kind: 'questions', target: 50, reward: '2 hint tokens' },
  { id: 'lab', title: 'Lab Time', line: 'Mix some potions in my lab.', detail: 'Alchemy for 10 minutes on 3 different days', kind: 'labdays', target: 3, reward: '1 hint token and a bonus clue' },
  { id: 'tunes', title: 'New Tunes', line: 'The Reindeer influencer dropped a new song. Find it.', detail: "Open the week's new song in Music", kind: 'song', target: 1, reward: '1 hint token' },
  { id: 'movie', title: 'Movie Night', line: "Detectives need a break too. Popcorn's ready.", detail: "Watch the week's video to the end", kind: 'video', target: 1, reward: '1 hint token' },
  { id: 'champ', title: 'Game Champ', line: 'Yoga bet me a treat you can\'t finish this game.', detail: 'Finish a round of the set Arcade game', kind: 'game', target: 1, reward: 'A case-board sticker' },
  { id: 'upgrade', title: 'Agency Upgrade', line: 'The Agency needs new tools.', detail: 'Add an app to your dashboard', kind: 'app', target: 1, reward: '1 hint token' },
];

export const SIDE_NARRATION = {
  slots: [N('In the corner of the Agency stood an old slot machine. Yoga found it at a yard sale.'), N('It only takes one kind of coin: a finished daily challenge.'), Y('It gives prizes. And sometimes SNACKS.')],
  errands: [N('Azalea has a list. Azalea always has a list.'), Z("A good detective keeps their brain sharp. Do my errands, and I'll pay you in hint tokens.")],
  gym: [Z('Yoga, point to France.'), N('Yoga pointed at his own tail.'), Z('We need practice.')],
  toys: [N('When the boot taker zoomed past Santa\'s sleigh, the wind blew 15 toys right out of his sack. They landed all over the world.'), Z('Santa will want those back.')],
  secret: [N('One morning, a sealed envelope appeared on the Agency doorstep. It said: "TOP SECRET. From an anonymous tipster."')],
};

export const HIDDEN_LABEL: Record<HiddenId, string> = { paw: 'a tiny paw print', croissant: 'a croissant', elephant: 'an elephant sticker', sheep: 'a sheep sticker' };

// Reaction memes from her Christmas meme pack (fine on the class dashboard; the quest is not shared publicly).
export const MEMES = {
  win: ['elf', 'f26zq', 'ew5nl', 'elftd', 'to5rz', '16ydgn', 'ad5k5g', '1g49cg'].map((m) => `${A}memes/${m}.jpg`),
  wrong: ['emqlj', 'f50j4', '1f5dtj', '20kpp6', 'dxkay', 'eve0n', '16zhx3', 'qbuq9'].map((m) => `${A}memes/${m}.jpg`),
  detour: ['87s1ya', '1ealwq', '2mxnhg'].map((m) => `${A}memes/${m}.jpg`),
  streak: ['2od9fm', '1zarel', 'ymmg1', 'ekotn', '1f7db5', 'eqrga'].map((m) => `${A}memes/${m}.jpg`),
  clips: ['3blxfd', '7xzsdo', '9de2en'].map((m) => `${A}memes/${m}.mp4`),
};
