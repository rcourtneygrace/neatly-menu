import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from './Icon';
import { Monogram } from './Monogram';
import { useSettings } from '../data/settings';
import './components.css';

export { Icon } from './Icon';
export type { IconName } from './Icon';

/** TF monogram + "Menu", centered at the top of each tab screen (SPEC 7). */
export function Wordmark() {
  return (
    <div className="wordmark" role="img" aria-label="Menu by Tidy Folk">
      <Monogram className="wordmark__monogram" />
      <span className="wordmark__menu t-wordmark" aria-hidden>
        Menu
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
  { to: '/prep', label: 'Prep List', icon: 'clipboard' },
  { to: '/meal-plan', label: 'Meal Plan', icon: 'grid' },
  { to: '/settings', label: 'Settings', icon: 'sliders' },
];

export function TabBar() {
  // Prep List shows only when it's on (Settings › Prep).
  const prepOn = !!useSettings()?.prepEnabled;
  return (
    <nav className="tabbar" aria-label="Tabs">
      {TABS.filter((tab) => prepOn || tab.to !== '/prep').map((tab) => (
        <NavLink key={tab.to} to={tab.to} className="tabbar__tab" aria-label={tab.label}>
          <Icon name={tab.icon} size={26} />
          <span className="tabbar__label t-label-tab">{tab.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
