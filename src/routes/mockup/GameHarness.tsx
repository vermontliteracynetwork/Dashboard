import { Suspense, lazy, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { useParams } from 'react-router-dom';
import { useStore } from '../../store/store';

// MOCK-UP ONLY (Build Queue 207 iPad check): opens one game with a throwaway test student and no login, so its
// layout can be checked at iPad sizes. Never linked from the app.
const GAMES: Record<string, LazyExoticComponent<ComponentType>> = {
  'bubble-shooter': lazy(() => import('../student/BubbleShooter')),
  'shape-dash': lazy(() => import('../student/ShapeDash')),
  alchemy: lazy(() => import('../student/Alchemy')),
  'quiz-mode': lazy(() => import('../student/QuizMode')),
  'castle-defense': lazy(() => import('../student/CastleDefense')),
  chess: lazy(() => import('../student/SlimeChess')),
  'cupcake-tycoon': lazy(() => import('../student/IdleTycoon')),
  'world-box': lazy(() => import('../student/WildMeasures')),
  'word-search': lazy(() => import('../student/WordSearch')),
  'farmers-market': lazy(() => import('../student/FarmersMarket')),
  supernature: lazy(() => import('../student/Supernature')),
  diary: lazy(() => import('../student/Diary')),
  restaurant: lazy(() => import('../student/Restaurant')),
  'sky-slap': lazy(() => import('../student/SkySlap')),
  // Student screens for V2 browser checks (no live data needed).
  home: lazy(() => import('../student/StudentHome')),
  arcade: lazy(() => import('../student/GamesHub')),
  'pet-finder': lazy(() => import('../student/PetFinder')),
  marketplace: lazy(() => import('../../components/Marketplace')),
  'teacher-students': lazy(() => import('../teacher/StudentsHub')),
  'rocket-chickens': lazy(() => import('../student/RocketChickens')),
  yoga: lazy(() => import('../student/YogasRevenge')),
  creaturemon: lazy(() => import('../student/Creaturemon')),
};

// Mock-up only: lets a browser test seed saves (for example a Restaurant that already owns McYoga).
(window as unknown as { __store?: typeof useStore }).__store = useStore;

export default function GameHarness() {
  const { id = '' } = useParams();
  const [ready] = useState(() => {
    const st = useStore.getState();
    if (!st.currentStudentId) {
      const sid = st.addStudent('Test', '🐶');
      useStore.setState({ currentStudentId: sid, role: 'student' } as never);
      (window as unknown as { __store?: unknown }).__store = useStore; // mock up page only: lets screenshots add sample data
    }
    return true;
  });
  const Game = GAMES[id];
  if (!Game || !ready) return <p>No game called {id}</p>;
  return <Suspense fallback={<p>Loading</p>}><Game /></Suspense>;
}
