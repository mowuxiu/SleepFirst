import { Routes, Route } from 'react-router-dom';
import { Layout } from '@/components/Layout';
import HomePage from '@/pages/HomePage/HomePage';
import SleepLogPage from '@/pages/SleepLogPage/SleepLogPage';
import TrendsPage from '@/pages/TrendsPage/TrendsPage';
import PlanPage from '@/pages/PlanPage/PlanPage';
import AssessmentPage from '@/pages/AssessmentPage/AssessmentPage';
import DataPage from '@/pages/DataPage/DataPage';
import NotFoundPage from '@/pages/NotFoundPage/NotFoundPage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="records" element={<SleepLogPage />} />
        <Route path="trends" element={<TrendsPage />} />
        <Route path="plan" element={<PlanPage />} />
        <Route path="assessment" element={<AssessmentPage />} />
        <Route path="data" element={<DataPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
