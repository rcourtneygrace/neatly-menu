import { useEffect, useRef } from 'react';
import { createHashRouter, Navigate, Outlet, RouterProvider, useLocation } from 'react-router-dom';
import { TabBar } from './ui';
import { UndoProvider } from './ui/undo';
import { ReminderBanner } from './ui/ReminderBanner';
import { useAppearance, useWeeklyReset } from './ui/appEffects';
import { useSettings } from './data/settings';
import { ThisWeekScreen } from './features/this-week/ThisWeekScreen';
import { ShoppingScreen } from './features/shopping/ShoppingScreen';
import { MealPlanScreen } from './features/meal-plan/MealPlanScreen';
import { PrepScreen } from './features/prep/PrepScreen';
import { CategoryScreen } from './features/meal-plan/CategoryScreen';
import { ReorderScreen } from './features/meal-plan/ReorderScreen';
import { MealHistoryScreen } from './features/meal-plan/MealHistoryScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { CategoriesScreen } from './features/settings/CategoriesScreen';
import { JoinScreen } from './features/settings/JoinScreen';
import { StyleGuideScreen } from './features/style-guide/StyleGuideScreen';

/**
 * Tab screens: the content scrolls in its own area and the tab bar sits below it, so the bar never
 * moves with the page (iPhone drags fixed bars along when the whole page bounces).
 */
function TabLayout() {
  const scroller = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [pathname]);
  return (
    <UndoProvider>
      <div className="app-shell">
        <div className="app-shell__scroll" ref={scroller}>
          <Outlet />
        </div>
        <TabBar />
      </div>
      <ReminderBanner />
    </UndoProvider>
  );
}

// Hash routing: works on GitHub Pages (no server rewrites) and when launched from the home screen.
const router = createHashRouter([
  {
    element: <TabLayout />,
    children: [
      { path: '/', element: <Navigate to="/this-week" replace /> },
      { path: '/this-week', element: <ThisWeekScreen /> },
      { path: '/shopping', element: <ShoppingScreen /> },
      { path: '/prep', element: <PrepScreen /> },
      { path: '/meal-plan', element: <MealPlanScreen /> },
      { path: '/meal-plan/reorder', element: <ReorderScreen /> },
      { path: '/meal-plan/category/:id', element: <CategoryScreen /> },
      { path: '/meal-plan/history', element: <MealHistoryScreen /> },
      { path: '/meal-plan/one-offs', element: <Navigate to="/meal-plan/history" replace /> },
      { path: '/settings', element: <SettingsScreen /> },
      { path: '/settings/categories', element: <CategoriesScreen /> },
    ],
  },
  { path: '/style-guide', element: <StyleGuideScreen /> },
  { path: '/join/:key', element: <JoinScreen /> },
  { path: '*', element: <Navigate to="/this-week" replace /> },
]);

export default function App() {
  const settings = useSettings();
  useWeeklyReset();
  useAppearance(settings?.appearance);
  return <RouterProvider router={router} />;
}
