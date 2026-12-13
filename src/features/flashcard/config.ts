import { decksFromParam, decksToParam, type Deck } from '../../domain/decks';
import type { FlashScope } from '../../domain/session';

export interface FlashConfig {
  scope: FlashScope;
  /** null = tất cả */
  count: number | null;
  decks?: Deck[] | null;
}

const SCOPES: FlashScope[] = ['due', 'new', 'all'];

export function flashConfigToParams(c: FlashConfig): URLSearchParams {
  const params = new URLSearchParams({ scope: c.scope, n: c.count === null ? 'all' : String(c.count) });
  const decks = decksToParam(c.decks);
  if (decks) params.set('decks', decks);
  return params;
}

export function flashConfigFromParams(p: URLSearchParams): FlashConfig {
  const scope = p.get('scope');
  const n = p.get('n');
  const num = Number(n);
  const decks = decksFromParam(p.get('decks'));
  return {
    scope: SCOPES.includes(scope as FlashScope) ? (scope as FlashScope) : 'due',
    count: n === 'all' ? null : Number.isInteger(num) && num > 0 ? num : 20,
    ...(decks ? { decks } : {}),
  };
}
