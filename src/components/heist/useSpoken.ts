// Holiday Heist read-aloud (Build Queue 905, her words: "TTS needs to be on automatically and start on default. words
// should pop up as they are said and the student should be able to click the screen to see the full message pop up").
// Reads a line aloud as soon as it shows and reports how many words have been said so far, so the screen can show
// the words one by one. If the voice never starts (no sound on the device), the words still appear at reading pace.
import { useCallback, useEffect, useState } from 'react';
import { sayLine } from '../../lib/heist/voice';
import type { CharId } from '../../lib/heist/types';

export const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);

export function useSpoken(text: string | undefined, who: CharId, fr: boolean | undefined, key: unknown) {
  const [word, setWord] = useState(-1);
  const [shown, setShown] = useState(0);
  const total = text ? wordsOf(text).length : 0;
  useEffect(() => {
    if (!text) return;
    let alive = true, started = false, fb = 0;
    setWord(-1); setShown(0);
    const tick = () => { if (!alive || started) return; setShown((s) => s + 1); fb = window.setTimeout(tick, 330); };
    fb = window.setTimeout(tick, 1500);
    sayLine(text, who, {
      fr, force: true,
      onWord: (i) => {
        if (!alive) return;
        if (i >= 0) { started = true; setWord(i); setShown((s) => Math.max(s, i + 1)); }
        else { setWord(-1); if (started) setShown(Number.MAX_SAFE_INTEGER); }
      },
    });
    return () => { alive = false; window.clearTimeout(fb); };
  }, [text, who, fr, key]); // eslint-disable-line react-hooks/exhaustive-deps
  const showAll = useCallback(() => setShown(Number.MAX_SAFE_INTEGER), []);
  const replay = useCallback(() => { if (text) sayLine(text, who, { fr, force: true, onWord: setWord }); }, [text, who, fr]);
  return { word, shown, full: shown >= total, showAll, replay };
}
