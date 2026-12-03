import { createRoot } from 'react-dom/client';
import SymbolMock from './SymbolMock';
import NewQuestionSet from '../teacher/NewQuestionSet';
import SelReportMock from './SelReportMock';
import PlinkoThemeBuilder from '../teacher/PlinkoThemeBuilder';
import FeelingsWheel from '../../components/FeelingsWheel';
import { HashRouter, Route, Routes } from 'react-router-dom';
import MockupSpecies from './MockupSpecies';
import ScienceLab from '../student/ScienceLab';
import YogasRevenge from '../student/YogasRevenge';
import GameHarness from './GameHarness';
import MainMenu from '../../components/MainMenu';
import StreakLayer from '../../components/StreakLayer';
import GameReportBubble from '../../components/GameReportBubble';
import TeacherHome from '../teacher/TeacherHome';
import RequireSettingsPin from '../../components/RequireSettingsPin';
import CreditsPage from '../teacher/CreditsPage';
import '../../index.css';

// MOCK-UP ONLY: a stand-alone page (no login, no database) for the Style fit check sheets, plus a no-login
// preview of the Science Lab (#/lab) for checking its layout, and the New question set page (#/new-set).
createRoot(document.getElementById('root')!).render(
  <HashRouter><Routes><Route path="/teacher" element={<TeacherHome />} /><Route path="/teacher/credits" element={<CreditsPage />} /><Route path="/teacher/game" element={<RequireSettingsPin />} /><Route path="/teacher/assignments" element={<TeacherHome />} /><Route path="/lab" element={<ScienceLab />} /><Route path="/yoga" element={<YogasRevenge />} /><Route path="/symbol" element={<SymbolMock />} /><Route path="/new-set" element={<NewQuestionSet />} /><Route path="/sel-report" element={<SelReportMock />} /><Route path="/theme-builder" element={<PlinkoThemeBuilder />} /><Route path="/feelings" element={<FeelingsWheel studentName="Azalea" onChoose={(n) => { (window as unknown as { picked?: string }).picked = n.w; }} />} /><Route path="/game/:id" element={<GameHarness />} /><Route path="/student/:id" element={<><GameHarness /><StreakLayer /><GameReportBubble /><MainMenu /></>} /><Route path="*" element={<MockupSpecies />} /></Routes></HashRouter>,
);
