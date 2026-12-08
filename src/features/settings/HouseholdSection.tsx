import { useState } from 'react';
import { updateSettings, useSettings } from '../../data/settings';
import {
  APP_URL,
  inviteLink,
  joinHousehold,
  leaveHousehold,
  parseInvite,
  startSharing,
  SYNC_ERRORS,
  syncNow,
  useSyncState,
} from '../../data/sync';
import { Sheet } from '../../ui/Sheet';

/** Hand a link to the iPhone share sheet, or copy it where sharing isn't available. */
async function shareLink(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(`${text}\n${url}`);
  return 'copied';
}

function ago(iso: string | null): string {
  if (!iso) return 'Not synced yet';
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return 'Synced just now';
  if (min < 60) return `Synced ${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `Synced ${h} hr ago`;
  return `Synced ${new Date(iso).toLocaleDateString()}`;
}


function Confirm({
  title,
  message,
  action,
  onConfirm,
  onClose,
}: {
  title: string;
  message: string;
  action: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="confirm">
        <p className="t-body">{message}</p>
        <button type="button" className="danger-button t-nav-title" onClick={onConfirm}>
          {action}
        </button>
      </div>
    </Sheet>
  );
}

/**
 * Settings › Household: its name, sharing it with the people you live with (one menu, kept in step on
 * every phone), or joining someone else's. Same design as Neatly Household.
 */
export function HouseholdSection() {
  const settings = useSettings();
  const sync = useSyncState();
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState('');
  const [confirmJoin, setConfirmJoin] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [status, setStatus] = useState<string>();
  if (!settings || !sync) return null;

  const saveName = () => {
    if (name !== null) void updateSettings({ householdName: name });
    setName(null);
  };

  const sendInvite = async (key: string) => {
    const r = await shareLink(
      `Join ${settings.householdName} on Menu by Tidy Folk`,
      `Join ${settings.householdName} on Menu by Tidy Folk. Open this link on your phone:`,
      inviteLink(key),
    );
    if (r === 'copied') setStatus('Invite link copied. Paste it into a message.');
  };

  const invite = async () => {
    if (sync.key) return sendInvite(sync.key);
    setBusy(true);
    setStatus('Setting up sharing…');
    try {
      const key = await startSharing();
      setStatus(undefined);
      await sendInvite(key);
    } catch (err) {
      setStatus(SYNC_ERRORS[(err as Error).message] ?? SYNC_ERRORS.failed);
    } finally {
      setBusy(false);
    }
  };

  const join = async (key: string) => {
    setBusy(true);
    setStatus('Joining the household…');
    try {
      await joinHousehold(key);
      setJoining(false);
      setCode('');
      setStatus("You're in. This phone now shares the household.");
    } catch (err) {
      setStatus(SYNC_ERRORS[(err as Error).message] ?? SYNC_ERRORS.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section className="settings-section">
        <h2 className="settings-section__label t-label-section">Household</h2>
        <div className="settings-group">
          <label className="settings-row">
            <span className="t-body-item">Name</span>
            <input
              className="settings-row__input t-body"
              value={name ?? settings.householdName}
              aria-label="Household name"
              maxLength={40}
              enterKeyHint="done"
              onFocus={() => setName(settings.householdName)}
              onChange={(e) => setName(e.target.value)}
              onBlur={saveName}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
          </label>
          {sync.key ? (
            <>
              <div className="settings-row settings-row--tall">
                <span className="settings-row__text">
                  <span className="t-body-item">Shared household</span>
                  <span className="t-footer settings-row__help">{sync.error ? SYNC_ERRORS[sync.error] : ago(sync.lastSyncedAt)}</span>
                </span>
              </div>
              <button type="button" className="settings-row settings-row--button" disabled={busy} onClick={invite}>
                <span className="t-body-item">Send invite link</span>
              </button>
              <button type="button" className="settings-row settings-row--button" disabled={busy} onClick={() => void syncNow()}>
                <span className="t-body-item">Sync now</span>
              </button>
              <button type="button" className="settings-row settings-row--button settings-row--danger" onClick={() => setConfirmLeave(true)}>
                <span className="t-body-item">Stop sharing on this phone</span>
              </button>
            </>
          ) : (
            <>
              <button type="button" className="settings-row settings-row--button" disabled={busy} onClick={invite}>
                <span className="settings-row__text">
                  <span className="t-body-item">Invite to this household</span>
                  <span className="t-footer settings-row__help">Share with your partner or family</span>
                </span>
              </button>
              <button type="button" className="settings-row settings-row--button" onClick={() => setJoining((j) => !j)}>
                <span className="settings-row__text">
                  <span className="t-body-item">Join someone else’s household</span>
                  <span className="t-footer settings-row__help">Paste an invite you were sent</span>
                </span>
              </button>
            </>
          )}
        </div>
        {!sync.key && joining && (
          <form
            className="settings-join"
            onSubmit={(e) => {
              e.preventDefault();
              const key = parseInvite(code);
              if (key) setConfirmJoin(key);
              else setStatus("That doesn't look like an invite link. Paste the whole link you were sent.");
            }}
          >
            <input
              className="settings-join__input t-input"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Paste the invite link"
              aria-label="Invite link"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              autoFocus
            />
            <button type="submit" className="primary-button t-nav-title" disabled={busy || !code.trim()}>
              Join
            </button>
          </form>
        )}
        <p className="settings-section__footer t-footer">
          {sync.key
            ? 'Anyone with the invite link can see and change this household’s menu. Only send it to people you live with.'
            : 'Invite someone you live with. You’ll both see the same Meal Plan, This Week and Shopping List.'}
        </p>
        {status && (
          <p className="settings-section__status t-caption" role="status">
            {status}
          </p>
        )}
      </section>

      <section className="settings-section">
        <h2 className="settings-section__label t-label-section">Share Menu by Tidy Folk</h2>
        <div className="settings-group">
          <button
            type="button"
            className="settings-row settings-row--button"
            onClick={async () => {
              const r = await shareLink(
                'Menu by Tidy Folk',
                'Try Menu by Tidy Folk for planning the week’s meals. Open this link, then Share → Add to Home Screen:',
                APP_URL,
              );
              if (r === 'copied') setStatus('Link copied. Paste it into a message.');
            }}
          >
            <span className="settings-row__text">
              <span className="t-body-item">Send Menu by Tidy Folk to someone</span>
              <span className="t-footer settings-row__help">A friend or family member</span>
            </span>
          </button>
        </div>
        <p className="settings-section__footer t-footer">They get their own blank copy. Their menu is separate from yours.</p>
      </section>

      {confirmJoin && (
        <Confirm
          title="Join this household?"
          message="The meals and plan on this phone will be replaced with the shared household’s. Your Appearance and reminder settings stay."
          action="Replace and join"
          onClose={() => setConfirmJoin(null)}
          onConfirm={() => {
            const k = confirmJoin;
            setConfirmJoin(null);
            void join(k);
          }}
        />
      )}
      {confirmLeave && (
        <Confirm
          title="Stop sharing?"
          message="This phone keeps its copy of the menu but stops syncing. The others keep sharing. You’ll need a new invite to rejoin."
          action="Stop sharing"
          onClose={() => setConfirmLeave(false)}
          onConfirm={async () => {
            setConfirmLeave(false);
            await leaveHousehold();
            setStatus('This phone no longer shares the household.');
          }}
        />
      )}
    </>
  );
}
