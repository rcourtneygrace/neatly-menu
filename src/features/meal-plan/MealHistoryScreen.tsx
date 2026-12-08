import { PushHeader } from '../../ui/controls';
import { HistoryList } from './HistoryList';
import './category-screen.css';

/** Meal History (SPEC 6.4.1): every category's history. Dinner's is also inside Dinner. */
export function MealHistoryScreen() {
  return (
    <main className="screen category-screen">
      <PushHeader
        backTo="/meal-plan"
        backLabel="Meal Plan"
        title="Meal History"
        subtitle="Dishes you’ve written in or taken off your Meal Plan. Add one to this week, or save it back to your Meal Plan."
      />
      <div className="category-screen__content">
        <HistoryList />
      </div>
    </main>
  );
}
