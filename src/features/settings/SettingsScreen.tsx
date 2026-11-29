import { Link } from 'react-router-dom';
import { PlaceholderScreen } from '../placeholder';

export function SettingsScreen() {
  return (
    <PlaceholderScreen title="Settings">
      {import.meta.env.DEV && (
        <Link to="/style-guide" className="t-caption-strong" style={{ color: 'var(--accent-text)' }}>
          Style Guide (debug)
        </Link>
      )}
    </PlaceholderScreen>
  );
}
