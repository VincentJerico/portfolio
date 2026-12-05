'use client';

import { Check, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from './Button';
import { IconSwap } from './IconSwap';

type State = 'idle' | 'copied' | 'failed';

const MESSAGES: Record<State, string> = {
  idle: '',
  copied: 'Copied to clipboard',
  failed: 'Copy failed — select the address instead',
};

/** Copies `value`; the result is shown next to the button and announced politely. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<State>('idle');
  const [attempt, setAttempt] = useState(0);

  // The result clears after a few seconds, so the button is ready to copy again.
  useEffect(() => {
    if (state === 'idle') return;
    const id = window.setTimeout(() => setState('idle'), 3000);
    return () => window.clearTimeout(id);
  }, [state, attempt]);

  // Optimistic (C55 D6): the check shows at once, and swaps back if the clipboard refuses.
  async function copy() {
    setState('copied');
    setAttempt((n) => n + 1);
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      setState('failed');
      setAttempt((n) => n + 1);
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      <Button onClick={copy}>
        <IconSwap
          show={state === 'copied' ? 'second' : 'first'}
          first={<Copy aria-hidden="true" className="size-4" />}
          second={
            <span key={attempt} className="success-pulse inline-flex">
              <Check aria-hidden="true" className="size-4 text-pass" />
            </span>
          }
        />
        {label}
      </Button>
      <span role="status" aria-live="polite" className="text-sm text-ink-muted">
        {state !== 'idle' && (
          <span key={attempt} className="reveal-in inline-block">
            {MESSAGES[state]}
          </span>
        )}
      </span>
    </span>
  );
}
