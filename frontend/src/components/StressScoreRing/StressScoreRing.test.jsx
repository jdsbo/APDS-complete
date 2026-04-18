import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StressScoreRing } from './StressScoreRing.jsx';

/*
 * NOTE: This test file MUST be `.test.jsx` (not `.test.js`).
 * Vite 8 / Oxc parser disables JSX in `.js` files. This is a [Rule 3 - Blocking]
 * deviation from the original plan snippet that named the file with `.test.js`.
 */

describe('StressScoreRing', () => {
  it('renders score and regime label for success state', () => {
    render(<StressScoreRing score={42} />);
    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-valuenow', '42');
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('Elevated')).toBeInTheDocument();
  });

  it('uses calm regime for low scores', () => {
    render(<StressScoreRing score={10} />);
    expect(screen.getByText('Calm')).toBeInTheDocument();
  });

  it('uses high regime for mid-high scores', () => {
    render(<StressScoreRing score={60} />);
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('uses extreme regime for >=75', () => {
    render(<StressScoreRing score={85} />);
    expect(screen.getByText('Extreme')).toBeInTheDocument();
  });

  it('renders loading state with aria-busy', () => {
    const { container } = render(<StressScoreRing score={0} state="loading" />);
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.getByText('...')).toBeInTheDocument();
  });

  it('renders empty state with -- and No data label', () => {
    render(<StressScoreRing score={null} state="empty" />);
    expect(screen.getByText('--')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  it('renders error state with ! and Unavailable label', () => {
    render(<StressScoreRing score={null} state="error" />);
    expect(screen.getByText('!')).toBeInTheDocument();
    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('renders stale state showing cached note when staleAt provided', () => {
    render(<StressScoreRing score={42} state="stale" staleAt="2026-01-01T10:00:00Z" />);
    expect(screen.getByText('(cached)')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
  });

  it('falls back to empty visual when score is null even in success state', () => {
    render(<StressScoreRing score={null} state="success" />);
    expect(screen.getByText('--')).toBeInTheDocument();
  });
});
