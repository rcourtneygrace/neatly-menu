import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import './components.css';

export { Icon } from './Icon';
export type { IconName } from './Icon';

/** "NEATLY. MENU", centered at the top of each tab screen. */
export function Wordmark() {
  return (
    <div className="wordmark t-wordmark" role="img" aria-label="Neatly Menu">
      <span className="wordmark__neatly" aria-hidden>
        NEATLY.
      </span>
      <span className="wordmark__menu" aria-hidden>
        MENU
      </span>
    </div>
  );
}

interface ScreenHeaderProps {
  title: string;
  subtitle?: ReactNode;
  /** Pill on the title row (Show notes, Hide checked, Reorder). */
  action?: ReactNode;
  /** Text button on the subtitle row (Clear Now, Uncheck all). */
  subtitleAction?: ReactNode;
}

export function ScreenHeader({ title, subtitle, action, subtitleAction }: ScreenHeaderProps) {
  return (
    <header className="sticky-header">
      <Wordmark />
      <div className="screen-header">
        <div className="screen-header__row">
          <h1 className="t-title-screen">{title}</h1>
          {action}
        </div>
        {(subtitle || subtitleAction) && (
          <div className="screen-header__row screen-header__subtitle-row">
            <p className="screen-header__subtitle t-caption">{subtitle}</p>
            {subtitleAction}
          </div>
        )}
      </div>
    </header>
  );
}

const TABS: { to: string; label: string; icon: IconName }[] = [
  { to: '/this-week', label: 'This Week', icon: 'calendar' },
  { to: '/shopping', label: 'Shopping List', icon: 'basket' },
  { to: '/meal-plan', label: 'Meal Plan', icon: 'grid' },
  { to: '/settings', label: 'Settings', icon: 'sliders' },
];

export function TabBar() {
  return (
    <nav className="tabbar" aria-label="Tabs">
      {TABS.map((tab) => (
        <NavLink key={tab.to} to={tab.to} className="tabbar__tab" aria-label={tab.label}>
          <Icon name={tab.icon} size={26} />
          <span className="tabbar__label t-label-tab">{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
