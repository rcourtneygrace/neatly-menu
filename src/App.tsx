import { createHashRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { TabBar } from './ui';
import { UndoProvider } from './ui/undo';
import { PlaceholderScreen } from './features/placeholder';
import { ThisWeekScreen } from './features/this-week/ThisWeekScreen';
import { MealPlanScreen } from './features/meal-plan/MealPlanScreen';
import { CategoryScreen } from './features/meal-plan/CategoryScreen';
import { ReorderScreen } from './features/meal-plan/ReorderScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { CategoriesScreen } from './features/settings/CategoriesScreen';
import { StyleGuideScreen } from './features/style-guide/StyleGuideScreen';

/** Tab screens show the bottom bar. */
function TabLayout() {
  return (
    <UndoProvider>
      <Outlet />
      <TabBar />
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
      { path: '/shopping', element: <PlaceholderScreen title="Shopping List" /> },
      { path: '/meal-plan', element: <MealPlanScreen /> },
      { path: '/meal-plan/reorder', element: <ReorderScreen /> },
      { path: '/meal-plan/category/:id', element: <CategoryScreen /> },
      { path: '/settings', element: <SettingsScreen /> },
      { path: '/settings/categories', element: <CategoriesScreen /> },
    ],
  },
  { path: '/style-guide', element: <StyleGuideScreen /> },
  { path: '*', element: <Navigate to="/this-week" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
