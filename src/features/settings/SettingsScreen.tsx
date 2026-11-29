import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { useCategories } from '../../data/hooks';
import { loadSampleData } from '../../data/sampleData';
import { categoryClass } from '../../domain/categoryColors';
import { Icon, ScreenHeader } from '../../ui';
import './settings.css';

/** Settings tab (SPEC 5.10). Appearance, Dinner, Weekly Reset and Reminder come in M7. */
export function SettingsScreen() {
  const categories = useCategories();
  return (
    <main className="screen settings">
      <ScreenHeader title="Settings" />
      <div className="settings__body">
        <section className="settings-section">
          <h2 className="settings-section__label t-label-section">Categories</h2>
          <div className="settings-group">
            <Link to="/settings/categories" className="settings-row">
              <span className="settings-row__label t-body-item">Manage categories</span>
              <span className="settings-row__value">
                <span className="stripes" aria-hidden>
                  {categories?.map((c) => <span key={c.id} className={`stripes__bar ${categoryClass(c.colorKey)}`} />)}
                </span>
                <span className="t-body">{categories?.length ?? ''}</span>
                <Icon name="chevron-right" size={18} />
              </span>
            </Link>
          </div>
        </section>
        <DeveloperSection />
      </div>
    </main>
  );
}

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
    <section className="settings-section">
      <h2 className="settings-section__label t-label-section">Developer</h2>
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
