import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { ChatMessage } from '../types/jarvis';

interface HistoryViewProps {
  messages: ChatMessage[];
  onClearHistory: () => void;
}

export function HistoryView({ messages, onClearHistory }: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'assistant' | 'user' | 'error'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return messages
      .slice()
      .reverse()
      .filter((item) => (roleFilter === 'all' ? true : item.role === roleFilter))
      .filter((item) => {
        if (!q) return true;
        const actionText = (item.actions ?? [])
          .map((a) => JSON.stringify(a))
          .join(' ')
          .toLowerCase();
        return item.text.toLowerCase().includes(q) || actionText.includes(q);
      });
  }, [messages, query, roleFilter]);

  return (
    <section aria-label="Interaction history" className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-lab-ink">History</h1>
          <p className="text-sm text-lab-ink-muted mt-0.5">
            Search past prompts, Jarvis replies, and executed micro:bit actions saved in this browser.
          </p>
        </div>

        <button
          type="button"
          onClick={onClearHistory}
          disabled={messages.length === 0}
          className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-medium text-lab-ink bg-lab-surface border border-lab-border rounded-md hover:bg-lab-subtle disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Clear history
        </button>
      </div>

      <div className="bg-lab-surface border border-lab-border rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-lab-border flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="w-3.5 h-3.5 text-lab-ink-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="history-search" className="sr-only">
              Search history
            </label>
            <input
              id="history-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search messages or commands..."
              className="w-full h-9 pl-8 pr-3 text-xs bg-lab-bg border border-lab-border rounded-md text-lab-ink placeholder:text-lab-ink-subtle focus:bg-lab-surface focus:border-accent focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filter by sender"
            className="inline-flex items-center p-0.5 bg-lab-subtle rounded-md border border-lab-border"
          >
            {(['all', 'assistant', 'user', 'error'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  roleFilter === key
                    ? 'bg-lab-surface text-lab-ink shadow-xs'
                    : 'text-lab-ink-muted hover:text-lab-ink'
                }`}
              >
                {key === 'all'
                  ? 'All'
                  : key === 'assistant'
                    ? 'Jarvis'
                    : key === 'user'
                      ? 'You'
                      : 'Errors'}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-sm text-lab-ink-muted">
            {messages.length === 0
              ? 'No interactions recorded yet. Send a command in Workbench to start logging.'
              : 'No entries match your search or filter.'}
          </p>
        ) : (
          <div className="divide-y divide-lab-border">
            {filtered.map((item) => {
              const serialCount = item.serialFramesSent?.length ?? 0;
              return (
                <article key={item.id} className="px-5 py-3.5 flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-4">
                    <span
                      className={`text-xs font-semibold ${
                        item.role === 'error'
                          ? 'text-red-700'
                          : item.role === 'assistant'
                            ? 'text-accent'
                            : 'text-lab-ink-muted'
                      }`}
                    >
                      {item.role === 'user'
                        ? 'You'
                        : item.role === 'error'
                          ? 'Error'
                          : 'Jarvis'}
                    </span>
                    <span className="text-[11px] font-mono text-lab-ink-subtle tabular-nums">
                      {item.timestamp}
                      {serialCount > 0 ? ` · ${serialCount} TX frame${serialCount === 1 ? '' : 's'}` : ''}
                    </span>
                  </div>
                  <p className="text-sm text-lab-ink">{item.text}</p>
                  {item.serialFramesSent && item.serialFramesSent.length > 0 && (
                    <p className="text-[11px] font-mono text-lab-ink-subtle break-all">
                      {item.serialFramesSent.join('  |  ')}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
