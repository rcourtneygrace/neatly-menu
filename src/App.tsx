import { createHashRouter, Navigate, Outlet, RouterProvider } from 'react-router-dom';
import { TabBar } from './ui';
import { PlaceholderScreen } from './features/placeholder';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { StyleGuideScreen } from './features/style-guide/StyleGuideScreen';

/** Tab screens show the bottom bar; pushed screens and sheets do not. */
function TabLayout() {
  return (
    <>
      <Outlet />
      <TabBar />
    </>
  );
}

// Hash routing: works on GitHub Pages (no server rewrites) and when launched from the home screen.
const router = createHashRouter([
  {
    element: <TabLayout />,
    children: [
      { path: '/', element: <Navigate to="/this-week" replace /> },
      { path: '/this-week', element: <PlaceholderScreen title="This Week" /> },
      { path: '/shopping', element: <PlaceholderScreen title="Shopping List" /> },
      { path: '/meal-plan', element: <PlaceholderScreen title="Meal Plan" /> },
      { path: '/settings', element: <SettingsScreen /> },
    ],
  },
  { path: '/style-guide', element: <StyleGuideScreen /> },
  { path: '*', element: <Navigate to="/this-week" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
