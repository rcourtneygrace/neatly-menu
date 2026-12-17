import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORY_COLOR_KEYS, CATEGORY_COLORS, categoryClass, DINNER_COLOR, type CategoryColorClassKey, type CategoryColorKey } from '../domain/categoryColors';
import { useCategoryColor } from './useCategoryColor';
import type { Category } from '../data/types';
import { Icon, type IconName } from './Icon';
import './controls.css';

/** 36 px rounded pill (SPEC 7): soft = surface background, filled = accent. */
export function Pill({
  children,
  icon,
  onClick,
  variant = 'soft',
  pressed,
  label,
}: {
  children: ReactNode;
  icon?: IconName;
  onClick: () => void;
  variant?: 'soft' | 'filled';
  pressed?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className={`pill pill--${variant}`}
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
    >
      {icon && <Icon name={icon} size={16} />}
      <span className={variant === 'filled' ? 't-caption-strong pill__bold' : 't-caption-strong'}>{children}</span>
    </button>
  );
}

/** Header for pushed screens: "‹ Back", optional color stripe, big title, subtitle. */
export function PushHeader({
  backTo,
  backLabel,
  title,
  subtitle,
  stripe,
  action,
}: {
  backTo: string;
  backLabel: string;
  title: string;
  subtitle?: ReactNode;
  stripe?: CategoryColorClassKey;
  /** A text button at the top right, across from the back link. */
  action?: ReactNode;
}) {
  return (
    <header className="push-header">
      <div className="push-header__nav">
        <Link to={backTo} className="push-header__back t-nav-action">
          <Icon name="chevron-left" size={22} />
          {backLabel}
        </Link>
        {action}
      </div>
      <div className="push-header__title-row">
        {stripe && <span className={`push-header__stripe ${categoryClass(stripe)}`} aria-hidden />}
        <h1 className="t-title-screen">{title}</h1>
      </div>
      {subtitle && <p className="push-header__subtitle t-caption">{subtitle}</p>}
    </header>
  );
}

/** Form field: label, "(optional)" note, then the control. */
export function Field({
  label,
  note,
  aside,
  htmlFor,
  children,
}: {
  label: string;
  note?: string;
  aside?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="field">
      <div className="field__label-row">
        <label className="field__label t-label-section" htmlFor={htmlFor}>
          {label}
        </label>
        {note && <span className="field__note t-footer">{note}</span>}
        {aside && <span className="field__aside">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

export function TextInput({
  id,
  value,
  onChange,
  placeholder,
  icon,
  autoFocus,
  maxLength,
  type = 'text',
  inputMode,
  onEnter,
  label,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: IconName;
  autoFocus?: boolean;
  maxLength?: number;
  type?: 'text' | 'url' | 'search';
  inputMode?: 'url' | 'text' | 'search';
  onEnter?: () => void;
  /** For screen readers, when there is no visible label. */
  label?: string;
}) {
  return (
    <div className="text-input">
      {icon && <Icon name={icon} size={18} className="text-input__icon" />}
      <input
        id={id}
        aria-label={label}
        className="text-input__control t-input"
        type={type}
        inputMode={inputMode}
        value={value}
        placeholder={placeholder}
        autoFocus={autoFocus}
        maxLength={maxLength}
        autoComplete="off"
        autoCapitalize={type === 'url' ? 'none' : 'sentences'}
        autoCorrect={type === 'url' ? 'off' : undefined}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onEnter) {
            e.preventDefault();
            onEnter();
          }
        }}
      />
    </div>
  );
}

/** One category as a pill in a picker; selected = accent border + check. */
export function CategoryPill({
  category,
  selected,
  onSelect,
}: {
  category: Pick<Category, 'name' | 'colorKey'> & { isDinner?: boolean };
  selected: boolean;
  onSelect: () => void;
}) {
  const colorOf = useCategoryColor();
  return (
    <button
      type="button"
      className={`cat-pill ${categoryClass(colorOf(category))}${selected ? ' cat-pill--selected' : ''}`}
      aria-pressed={selected}
      onClick={onSelect}
    >
      {selected && <Icon name="check" size={16} />}
      <span>{category.name}</span>
    </button>
  );
}

/** 5 × 4 grid of the 20 category colors (Edit Category). */
export function ColorPicker({ value, onChange }: { value: CategoryColorKey; onChange: (key: CategoryColorKey) => void }) {
  return (
    <div className="swatches" role="radiogroup" aria-label="Color">
      {CATEGORY_COLOR_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          aria-label={CATEGORY_COLORS[key].name}
          className={`swatch ${categoryClass(key)}${value === key ? ' swatch--selected' : ''}`}
          onClick={() => onChange(key)}
        >
          {value === key && <Icon name="check" size={22} />}
        </button>
      ))}
    </div>
  );
}

/**
 * Edit Category for Dinner (SPEC 9.2.1): Dinner always has the brand color, so the picker becomes
 * this read-only row.
 */
export function DinnerBrandColor() {
  return (
    <div className="dinner-color">
      <div className="dinner-color__row">
        <span className={`dinner-color__dot ${categoryClass(DINNER_COLOR.key)}`} aria-hidden />
        <span className="t-body-item">{DINNER_COLOR.name}</span>
      </div>
      <p className="dinner-color__caption t-footer">
        Dinner always has the brand color so the main meal stands out.
      </p>
    </div>
  );
}

/** Tinted header bar for a category (Edit Category preview, This Week groups). */
export function CategoryHeaderPreview({ name, colorKey, mode }: { name: string; colorKey: CategoryColorClassKey; mode: 'light' | 'dark' }) {
  return (
    <div className={`cat-preview theme-${mode} ${categoryClass(colorKey)}`}>
      <span className="cat-preview__name t-heading-group">{name || 'Category'}</span>
      <span className="cat-preview__mode t-caption-strong">{mode === 'light' ? 'Light mode' : 'Dark mode'}</span>
    </div>
  );
}

export function SectionLabel({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="section-label">
      <h2 className="t-label-section">{children}</h2>
      {aside}
    </div>
  );
}

export function DangerButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="danger-button t-nav-title" onClick={onClick} disabled={disabled}>
      <Icon name="trash" size={18} />
      {children}
    </button>
  );
}

/** Search field ("Search your dinners"). */
export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="search-field">
      <Icon name="search" size={18} />
      <input
        className="search-field__input t-input"
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        autoComplete="off"
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

