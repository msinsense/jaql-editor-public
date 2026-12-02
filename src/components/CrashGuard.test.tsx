import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CrashGuard } from './CrashGuard';

function Boom({ fail }: { fail: boolean }) {
  if (fail) throw new Error('bad filter');
  return <p>fine</p>;
}

beforeEach(() => {
  // React logs caught render errors; keep the test output clean.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CrashGuard', () => {
  it('shows the error instead of crashing, then recovers on a new reset key', () => {
    const { rerender } = render(
      <CrashGuard name="filters panel" resetKey={1}>
        <Boom fail />
      </CrashGuard>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      "The filters panel can't show these filters.",
    );
    expect(screen.getByRole('alert')).toHaveTextContent('bad filter');

    rerender(
      <CrashGuard name="filters panel" resetKey={2}>
        <Boom fail={false} />
      </CrashGuard>,
    );
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});
