import { ScreenHeader } from '../ui';

/** Stand-in for tab screens until their milestone is built. */
export function PlaceholderScreen({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="screen">
      <ScreenHeader title={title} />
      <div style={{ padding: '16px var(--gutter)' }}>{children}</div>
    </main>
  );
}
