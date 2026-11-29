import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { loadSampleData } from '../../data/sampleData';
import { PlaceholderScreen } from '../placeholder';
import './settings.css';

/** Temporary while building (removed in M8): sample data and the Style Guide. */
function DeveloperSection() {
  const counts = useLiveQuery(async () => ({
    categories: await db.categories.count(),
    items: await db.items.count(),
    picks: await db.picks.count(),
  }));
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    try {
      await loadSampleData();
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <section className="dev">
      <h2 className="t-label-section dev__label">Developer</h2>
      <div className="dev__card">
        <p className="t-caption dev__counts">
          {counts ? `${counts.categories} categories · ${counts.items} items · ${counts.picks} on This Week` : ' '}
        </p>
        {confirming ? (
          <div className="dev__row">
            <span className="t-caption">Replace everything with the sample meals?</span>
            <button type="button" className="dev__button t-caption-strong" onClick={load} disabled={busy}>
              {busy ? 'Loading…' : 'Replace'}
            </button>
            <button type="button" className="dev__text t-caption-strong" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" className="dev__button t-caption-strong" onClick={() => setConfirming(true)}>
            Load sample meals
          </button>
        )}
        <Link to="/style-guide" className="dev__text t-caption-strong">
          Style Guide
        </Link>
      </div>
    </section>
  );
}

export function SettingsScreen() {
  return (
    <PlaceholderScreen title="Settings">
      <DeveloperSection />
    </PlaceholderScreen>
  );
}
