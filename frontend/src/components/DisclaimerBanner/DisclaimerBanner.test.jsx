import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DisclaimerBanner } from './DisclaimerBanner.jsx';

/*
 * DisclaimerBanner regression suite (DEBT-03).
 *
 * Gates the refactor of Footer.jsx to consume a NEW `footer` variant rather
 * than duplicate the disclaimer copy. The `compact` and `full` variants MUST
 * remain unchanged — they back Phase 8 signal cards, News tab top+bottom, and
 * VersionBanner. A character-for-character assertion on the `footer` variant
 * gates against copy drift.
 */

describe('DisclaimerBanner', () => {
  it('full variant (default) renders the full disclaimer copy with role="note"', () => {
    render(<DisclaimerBanner />);
    expect(screen.getByRole('note')).toHaveTextContent(
      /APDS is a research and educational tool\. Information shown is not investment advice\. Consult a licensed financial advisor before making investment decisions\./
    );
  });

  it('compact variant renders exactly "Not investment advice." (no advisor sentence)', () => {
    const { container } = render(<DisclaimerBanner variant="compact" />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    expect(p.textContent).toBe('Not investment advice.');
  });

  it('footer variant renders exactly "Not investment advice. Consult a licensed financial advisor."', () => {
    const { container } = render(<DisclaimerBanner variant="footer" />);
    const p = container.querySelector('p');
    expect(p).not.toBeNull();
    // DEBT-03 character-for-character contract — any drift breaks the regression gate.
    expect(p.textContent).toBe('Not investment advice. Consult a licensed financial advisor.');
  });

  it('footer variant is a bare <p> without role="note" (outer <footer> owns landmark)', () => {
    render(<DisclaimerBanner variant="footer" />);
    // role="note" belongs to `full` variant only.
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('unknown variant falls back to full (safe default)', () => {
    render(<DisclaimerBanner variant="unknown" />);
    expect(screen.getByRole('note')).toBeInTheDocument();
  });
});
