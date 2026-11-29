import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { updateSettings, useSettings } from '../data/settings';
import { isReminderDue, REMINDER_TEXT } from '../domain/reset';
import { Icon } from './Icon';
import './reminder.css';

/** In-app weekly reminder (SPEC 6.7): shows once per week after the reminder day and time. */
export function ReminderBanner() {
  const settings = useSettings();
  const navigate = useNavigate();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const tick = () => setNow(new Date());
    const onVisible = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(tick, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, []);

  if (!settings || !isReminderDue(now, settings)) return null;
  const dismiss = () => updateSettings({ lastReminderShownAt: Date.now() });

  return (
    <div className="reminder" role="status">
      <Icon name="calendar" size={22} />
      <p className="reminder__text t-body-item">{REMINDER_TEXT}</p>
      <button
        type="button"
        className="reminder__open t-caption-strong"
        onClick={() => {
          void dismiss();
          navigate('/meal-plan');
        }}
      >
        Open Meal Plan
      </button>
      <button type="button" className="reminder__close" aria-label="Dismiss reminder" onClick={dismiss}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}
