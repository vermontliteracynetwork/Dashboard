// Build Queue 854 (her words: "move all the licensing accredations to its own page"). The art and sound credits that
// used to run down the bottom of the teacher Overview. Each license that asks for a visible credit is listed here; add
// a line whenever a new asset needs one.
// Why each is here: Penzilla's Basic GUI Bundle, the Poly Pizza and Sketchfab CC BY models, and Pixel UI Free (exact
// string from its LICENSE.txt) all require a visible credit. The Alien costume is a Sketchfab Standard license (credited
// as a courtesy). Kenney's packs are CC0 (credited as a courtesy).
export interface Credit { what: string; credit: string }

export const CREDITS: Credit[] = [
  { what: 'Computer winter theme', credit: 'Christmas dog art by Stefanie Shank (personal use license, approved 2026-12-04)' },
  { what: 'Buttons, panels and icons', credit: 'Graphics created by Penzilla Design' },
  { what: 'Farm animals', credit: 'Farm animal models: "Poly by Google" and jeremy, via Poly Pizza (CC BY)' },
  { what: 'Castle Defense', credit: 'Castle model: "Low Poly Castle" by treymill33, via Sketchfab (CC BY 4.0)' },
  { what: 'Pixel games', credit: 'Pixel UI Free by heyheythere - https://heyheythere.itch.io/pixel-ui-free - CC BY 4.0' },
  { what: 'Slime Chess', credit: 'Chess Set model by Jarlan Perez, via Poly Pizza (CC BY)' },
  { what: 'Style', credit: 'Space Alien costume: "Cute Alien Character" by Ndevisuals, via Sketchfab' },
  { what: 'The Seamstress', credit: 'Seamstress: "Low Poly Building" by Sparkling_Milk, "Seamstress Dreaming" by Edu1984, and Bawk the rooster ("CrazyCock Character low poly animated" by MichielA), via Sketchfab (CC BY 4.0)' },
  { what: 'Shape Dash', credit: 'Shape Dash: "Shape Characters" and Construct platformer art by Kenney (CC0).' },
  { what: 'Space Bowling', credit: 'Space Bowling: "Alien cat bowling pins" by gloomrockcreates (CC BY 4.0); Asteroid, Comet, Flying Saucer and Space Shuttle by Poly by Google (CC BY); bowling strike sounds by juskiddink via qubodup (CC BY-SA 3.0); voice clips by Aimee Smith (CC BY 4.0); planets, skyboxes and sci-fi sounds by Kenney (CC0)' },
  { what: 'Town Square', credit: 'Town Square: car bump jump sound "cfork jump" by qubodup (CC BY 3.0)' },
  { what: 'Holiday Heist', credit: 'Holiday Heist: Pixel Sleigh font by Mirz (Michelle Lehmann); Fredoka font (SIL Open Font License) and Winter and Holiday Kit Lite by Rasterloom; Double C\'s Pixel World Map; pixel flags by DaFluffyPotato; Cozy Christmas SFX by Spaceyyy; Christmas Slot Machine Kit by Mulato; Raw Signal Casino Slots Lite; Snoblin Slot Machine; RPG Christmas Pack by DecoyPixel; Winter Textures by Kelano Studio; Cozy Desk UI: Christmas Edition; XmasFree; Free Christmas Pixel Effects; toy icons demo pack; Christmas memes pack' },
];
