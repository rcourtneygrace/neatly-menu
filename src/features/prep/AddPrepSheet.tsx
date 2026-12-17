import { useState } from 'react';
import { setThisWeekPrep } from '../../data/prepPlan';
import type { PrepPlanItem } from '../../domain/prepPlan';
import { Icon } from '../../ui';
import { Sheet } from '../../ui/Sheet';
import '../../ui/spices-field.css';

/**
 * Add to this week (SPEC 5.7.1): pick-only, like the Spices picker without its text field or Edit.
 * Add sets this week's list to what's picked; swiping down closes without changes.
 */
export function AddPrepSheet({
  plan,
  picked: initial,
  onClose,
  onEditPlan,
}: {
  plan: PrepPlanItem[];
  picked: string[];
  onClose: () => void;
  onEditPlan: () => void;
}) {
  const [picked, setPicked] = useState(() => new Set(initial));

  function toggle(id: string) {
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const footer = plan.length ? (
    <button
      type="button"
      className="primary-button prep-sheet__primary t-nav-action-strong"
      onClick={async () => {
        await setThisWeekPrep([...picked]);
        onClose();
      }}
    >
      Add
    </button>
  ) : undefined;

  return (
    <Sheet title="Add to this week" leading={null} onClose={onClose} footer={footer}>
      {plan.length ? (
        <div className="spices-sheet">
          <p className="t-caption spices-sheet__help">Tap what you want to prep this week. To add or change items, use Prep plan.</p>
          <div className="spices-sheet__chips" role="group" aria-label="Prep plan">
            {plan.map((p) => {
              const on = picked.has(p.id);
              return (
                <button key={p.id} type="button" className={`spice-chip t-caption-strong${on ? ' spice-chip--on' : ''}`} aria-pressed={on} onClick={() => toggle(p.id)}>
                  {on && <Icon name="check" size={14} />}
                  {p.name}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="prep-empty prep-empty--plain">
          <h3 className="t-title-popup">Your Prep plan is empty</h3>
          <p className="t-caption prep-empty__text">Add the things you might prep, then pick them here each week.</p>
          <button type="button" className="prep-empty__add t-nav-action-strong" onClick={onEditPlan}>
            <Icon name="pencil" size={16} />
            Edit Prep plan
          </button>
        </div>
      )}
    </Sheet>
  );
}
