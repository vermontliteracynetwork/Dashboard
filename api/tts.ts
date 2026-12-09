import type { VercelRequest, VercelResponse } from '@vercel/node';

// Human text to speech (teacher 2026-10-12: "tts voices need to be completely human, no more robot
// sounds"). Browsers only have the voices installed on the device, and many sound robotic, so the app
// asks this function for a real neural voice (OpenAI's gpt-4o-mini-tts) and plays the MP3. It only
// works once OPENAI_API_KEY is set in the Vercel project; until then it answers 501 and the app uses
// the most human voice on the device instead. Answers are cached by Vercel's CDN for a year, keyed by
// the exact text and voice, so a line that is read again (a question, a host's greeting) costs nothing.

const VOICES: Record<string, { voice: string; instructions: string }> = {
  reader: { voice: 'coral', instructions: 'Read clearly and warmly at a calm, steady pace, like a kind teacher reading aloud to a middle school student. Natural and human, never robotic.' },
  doc: { voice: 'ash', instructions: 'You are Doc Fishing, a friendly fishing guide from Australia and the host of a kids fishing game. Speak with a natural, smooth Australian accent: relaxed, warm and easygoing, like a real person chatting on a sunny dock. Smooth and human, never robotic.' },
  // Build Queue 395 (her words: "model docs voice as closely as possible in sound, tone, kadence, etc. to the file i uploaded
  // from the voice actor"). Measured from her clips: a high, very bouncy voice (middle about 220 Hz, swinging from about 120 to
  // 350 Hz) at a quick, punchy pace. This is a stock voice styled to match that sound, not a copy of the actor. A new key
  // ('doc2') so the old Australian lines saved by the CDN are not replayed.
  doc2: { voice: 'verse', instructions: 'You are Doc, the host of a kids fishing game: a high-energy, excitable old adventurer. Speak with a bright, slightly raspy voice pitched a little high, with big bouncy swings up and down in pitch, quick punchy pacing in short bursts, dramatic emphasis on key words, little gasps of excitement and an eager, cheeky, larger-than-life cartoon delivery. General American accent. Always warm and friendly, never scary.' },
  country: { voice: 'ash', instructions: 'Friendly, upbeat country voice with a light Southern accent.' },
  posh: { voice: 'fable', instructions: 'A small, prim, slightly posh and playful British voice.' },
  deep: { voice: 'onyx', instructions: 'Deep, calm and steady.' },
  warm: { voice: 'ash', instructions: 'Warm and a little gravelly, friendly.' },
  calm: { voice: 'sage', instructions: 'Calm and unhurried, gentle.' },
  crisp: { voice: 'nova', instructions: 'Crisp, clear and precise.' },
  upbeat: { voice: 'echo', instructions: 'Friendly and upbeat.' },
  bright: { voice: 'shimmer', instructions: 'Bright and friendly.' },
  cheerful: { voice: 'coral', instructions: 'Light and cheerful.' },
  playful: { voice: 'ballad', instructions: 'Playful and quick, full of energy.' },
  pet: { voice: 'coral', instructions: 'You are a tiny, cute pet. Say this in a small, squeaky, happy voice.' },
  // Holiday Heist (Build Queue 897): one voice per character. Every voice stays warm and kid friendly, even the suspects.
  hh_narrator: { voice: 'fable', instructions: 'You are the narrator of a cozy, funny Christmas mystery for kids. Read like a warm storyteller by a fireplace: clear, gentle, a little dramatic at the twists, at a calm pace.' },
  hh_yoga: { voice: 'echo', instructions: 'You are Yoga, a goofy, lovable dog detective who was framed for stealing Christmas. Bouncy, excitable, a little silly and always hungry for snacks, but never loud or harsh.' },
  hh_azalea: { voice: 'nova', instructions: 'You are Azalea, a clever, kind and slightly bossy detective partner. Crisp, confident and encouraging, like a smart big sister explaining a clue.' },
  hh_chief: { voice: 'onyx', instructions: 'You are the Head Elf of the North Pole: very serious about clipboards and paperwork, a little fussy, and secretly very silly. Clear, bouncy and warm, never scary.' },
  hh_santa: { voice: 'ash', instructions: 'You are Santa Claus. Warm, jolly and grandfatherly, a deep friendly chuckle in your voice, never scary.' },
  hh_ginger: { voice: 'ballad', instructions: 'You are a nervous, quick-talking gingerbread cookie. Fast, a little squeaky and jumpy, but friendly.' },
  // Build Queue 909: version 2 cast. Everyone likes everyone, even when grumpy or accused.
  hh_holly: { voice: 'verse', instructions: 'You are Detective Holly Jinglesworth, a very serious, mysterious detective elf. Calm, low and clipped, like you are keeping a secret, but kind underneath.' },
  hh_dasher: { voice: 'shimmer', instructions: 'You are Dasher, a show-off reindeer who loves fancy hooves and dancing. Bright, bubbly and dramatic, very proud and very friendly.' },
  hh_snowman: { voice: 'sage', instructions: 'You are Chilly, a jolly, happy snowman with a magic hat who loves to sing and dance. Big, warm, cheerful and bouncy, always laughing.' },
  hh_gracie: { voice: 'coral', instructions: 'You are Gracie, the sweetest, kindest cousin of the Grinch. Warm, gentle, happy and a little giggly.' },
  hh_grinch: { voice: 'onyx', instructions: 'You are the Grinch: grumpy, dry and sarcastic, with a sigh in your voice, but never mean. Secretly soft hearted. Funny, not scary.' },
  hh_walnut: { voice: 'alloy', instructions: 'You are Sergeant Walnut, a toy nutcracker soldier. Stiff, formal and proud, says sir a lot, cheerful and loyal.' },
  hh_rudolph: { voice: 'echo', instructions: 'You are Rudolph, a sweet, shy young reindeer with a stuffy nose from a cold. Soft, sniffly and gentle, a little embarrassed.' },
  hh_mrsclaus: { voice: 'shimmer', instructions: 'You are Mrs. Claus, cozy, kind and grandmotherly, who loves to knit and bake.' },
  hh_crypto: { voice: 'verse', instructions: 'A quick, friendly elf.' },
  hh_cousin: { voice: 'coral', instructions: 'A friendly, warm voice.' },
  hh_roomba: { voice: 'alloy', instructions: 'A cheerful, light voice.' },
  hh_influencer: { voice: 'shimmer', instructions: 'A bright, bubbly voice.' },
  hh_animal: { voice: 'coral', instructions: 'You are a friendly zoo animal helping detectives. Warm, playful and a little silly.' },
  hh_french: { voice: 'fable', instructions: 'You are a friendly French cafe owner. Speak with a light, warm French accent, slowly and clearly so kids can follow.' },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const key = process.env.OPENAI_API_KEY;
  if (req.query.probe) { res.setHeader('Cache-Control', 'no-store'); res.status(key ? 200 : 501).json({ ready: !!key }); return; }
  if (!key) { res.status(501).json({ error: 'Human voices are not set up yet.' }); return; }
  // Only this app may use it (the voice service costs money per line).
  const from = String(req.headers.referer ?? req.headers.origin ?? '');
  const host = String(req.headers.host ?? '');
  if (from && host && !from.includes(host)) { res.status(403).json({ error: 'Not allowed.' }); return; }
  const text = typeof req.query.text === 'string' ? req.query.text.trim().slice(0, 900) : '';
  if (!text) { res.status(400).json({ error: 'Missing text.' }); return; }
  const v = VOICES[typeof req.query.v === 'string' ? req.query.v : 'reader'] ?? VOICES.reader;
  try {
    const r = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-4o-mini-tts', voice: v.voice, input: text, instructions: v.instructions, response_format: 'mp3' }),
    });
    if (!r.ok) { res.status(502).json({ error: 'The voice service did not answer.' }); return; }
    const audio = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable');
    res.status(200).send(audio);
  } catch {
    res.status(502).json({ error: 'The voice service did not answer.' });
  }
}
