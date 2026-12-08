import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { joinHousehold, parseInvite, SYNC_ERRORS, useSyncState } from '../../data/sync';
import { Wordmark } from '../../ui';
import './settings.css';

function inHomeScreenApp(): boolean {
  return matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
}

/**
 * Opened from an invite link. On iPhone, Safari and the Home Screen app keep separate data,
 * so in Safari we explain how to join from the Home Screen app instead.
 */
export function JoinScreen() {
  const navigate = useNavigate();
  const params = useParams();
  const key = parseInvite(params.key ?? '');
  const sync = useSyncState();
  const [status, setStatus] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [inBrowser, setInBrowser] = useState(false);
  const app = inHomeScreenApp();

  const join = async () => {
    if (!key) return;
    setBusy(true);
    setStatus('Joining the household…');
    try {
      await joinHousehold(key);
      navigate('/this-week', { replace: true });
    } catch (err) {
      setStatus(SYNC_ERRORS[(err as Error).message] ?? "Couldn't join just now. Please try again.");
      setBusy(false);
    }
  };

  return (
    <main className="join">
      <Wordmark />
      <h1 className="t-title-screen join__title">Join a household</h1>
      {!key ? (
        <p className="t-body">This invite link is incomplete. Ask for the link again.</p>
      ) : sync?.key === key ? (
        <>
          <p className="t-body">This phone is already part of this household.</p>
          <button type="button" className="primary-button t-nav-title" onClick={() => navigate('/this-week', { replace: true })}>
            Go to This Week
          </button>
        </>
      ) : !app && !inBrowser ? (
        <>
          <p className="t-body">You’ve been invited to share a household’s menu on Menu by Tidy Folk.</p>
          <ol className="join__steps t-body">
            <li>
              Tap <strong>Copy invite</strong> below.
            </li>
            <li>
              Tap the Share button in Safari, then <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Open Menu from your Home Screen, go to <strong>Settings</strong>, tap <strong>Join someone else’s household</strong>{' '}
              and paste the invite.
            </li>
          </ol>
          <p className="t-caption join__hint">Already have Menu on your Home Screen? Copy the invite and paste it there in Settings.</p>
          <button
            type="button"
            className="primary-button t-nav-title"
            onClick={async () => {
              await navigator.clipboard.writeText(window.location.href);
              setCopied(true);
            }}
          >
            {copied ? 'Invite copied' : 'Copy invite'}
          </button>
          <button type="button" className="text-button t-caption-strong" onClick={() => setInBrowser(true)}>
            Use Menu by Tidy Folk in this browser instead
          </button>
        </>
      ) : (
        <>
          <p className="t-body">You’ve been invited to share a household’s menu on Menu by Tidy Folk.</p>
          <p className="t-caption join__hint">The meals and plan already on this phone will be replaced with the shared household’s.</p>
          <button type="button" className="primary-button t-nav-title" disabled={busy} onClick={join}>
            Join household
          </button>
        </>
      )}
      {status && (
        <p className="t-caption join__hint" role="status">
          {status}
        </p>
      )}
    </main>
  );
}
