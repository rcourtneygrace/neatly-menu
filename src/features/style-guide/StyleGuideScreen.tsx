import { Link } from 'react-router-dom';
import { CATEGORY_COLOR_KEYS, CATEGORY_COLORS, categoryClass, DINNER_COLOR } from '../../domain/categoryColors';
import { Icon, type IconName, Wordmark } from '../../ui';
import './style-guide.css';

const APP_TOKENS = [
  'bg-page',
  'bg-surface',
  'bg-raised',
  'border-divider',
  'border-strong',
  'text-primary',
  'text-secondary',
  'text-on-tint',
  'text-checked',
  'accent-fill',
  'accent-text',
  'accent-soft',
  'accent-on',
  'banner-bg',
  'banner-text',
  'banner-action',
  'danger-bg',
  'danger-text',
  'control-off',
  'scrim',
  'brand-leaf',
];

const TEXT_STYLES: [className: string, name: string, meta: string][] = [
  ['t-title-screen', 'Title/Screen', 'Bold 34/41'],
  ['t-title-sheet-item', 'Title/Sheet item', 'Bold 30/36'],
  ['t-title-dinner', 'Dinner card title', 'Bold 28/32'],
  ['t-title-popup', 'Title/Pop-up', 'Bold 22/26'],
  ['t-heading-card', 'Heading/Category card', 'Bold 20/24'],
  ['t-heading-group', 'Heading/Category group', 'Bold 19/24'],
  ['t-nav-title', 'Nav/Bar title', 'SemiBold 17/22'],
  ['t-nav-action', 'Nav/Bar action', 'Regular 17/22'],
  ['t-nav-action-strong', 'Nav/Bar action strong', 'Bold 17/22'],
  ['t-body-item', 'Body/Item', 'Medium 16/22'],
  ['t-body', 'Body/Regular', 'Regular 16/24'],
  ['t-input', 'Body/Input', 'Regular 17/24'],
  ['t-caption', 'Caption/Regular', 'Regular 14/20'],
  ['t-footer', 'Caption/Footer', 'Regular 13/18'],
  ['t-caption-strong', 'Caption/Strong', 'SemiBold 14/20'],
  ['t-label-section', 'Label/Section', 'SemiBold 13/16 caps'],
  ['t-eyebrow', 'Label/Eyebrow', 'Bold 13/16 caps'],
  ['t-label-tab', 'Label/Tab', 'Medium 11/13'],
  ['t-tag', 'Label/Tag', 'Bold 11/13'],
];

const ICONS: IconName[] = [
  'calendar',
  'basket',
  'grid',
  'sliders',
  'notes',
  'x',
  'check',
  'plus',
  'minus',
  'pencil',
  'chevron-down',
  'chevron-right',
  'chevron-left',
  'link',
  'book',
  'external',
  'list',
  'drag',
  'reorder',
  'trash',
  'clipboard',
];

function Modes({ children }: { children: React.ReactNode }) {
  return (
    <div className="sg__modes">
      <div className="sg__mode theme-light">
        <span className="t-label-section">Light</span>
        {children}
      </div>
      <div className="sg__mode theme-dark">
        <span className="t-label-section">Dark</span>
        {children}
      </div>
    </div>
  );
}

/** Debug screen (M1): every color in light and dark, every text style, every icon. */
export function StyleGuideScreen() {
  return (
    <main className="sg">
      <Link to="/settings" className="sg__back t-nav-action">
        <Icon name="chevron-left" /> Settings
      </Link>
      <Wordmark />
      <h1 className="t-title-screen" style={{ marginTop: 12 }}>
        Style Guide
      </h1>

      <section className="sg__section">
        <h2 className="t-label-section">App colors</h2>
        <Modes>
          {APP_TOKENS.map((token) => (
            <div className="sg__token" key={token}>
              <span className="sg__chip" style={{ background: `var(--${token})` }} />
              <span className="sg__token-name t-footer">{token}</span>
            </div>
          ))}
        </Modes>
      </section>

      <section className="sg__section">
        <h2 className="t-label-section">Category colors</h2>
        <Modes>
          {[...CATEGORY_COLOR_KEYS, DINNER_COLOR.key].map((key) => (
            <div className={`sg__cat ${categoryClass(key)}`} key={key}>
              <div className="sg__cat-head">
                <span className="sg__swatch" />
                <span className="sg__cat-name t-body-item">
                  {key === DINNER_COLOR.key ? `Dinner · ${DINNER_COLOR.name}` : CATEGORY_COLORS[key].name}
                </span>
              </div>
              <div style={{ padding: '6px 10px' }}>
                <span className="sg__cat-eyebrow t-eyebrow">Accent</span>
              </div>
            </div>
          ))}
        </Modes>
      </section>

      <section className="sg__section">
        <h2 className="t-label-section">Text styles</h2>
        <div className="sg__type">
          {TEXT_STYLES.map(([className, name, meta]) => (
            <div key={className}>
              <div className={className}>{name}</div>
              <div className="sg__type-meta t-footer">
                .{className} · {meta}
              </div>
            </div>
          ))}
          <div>
            <div className="t-wordmark">NEATLY. MENU</div>
            <div className="sg__type-meta t-footer">.t-wordmark · System Heavy 15/18, 20% tracking</div>
          </div>
        </div>
      </section>

      <section className="sg__section">
        <h2 className="t-label-section">Icons</h2>
        <div className="sg__icons">
          {ICONS.map((name) => (
            <Icon key={name} name={name} label={name} />
          ))}
        </div>
      </section>
    </main>
  );
}
