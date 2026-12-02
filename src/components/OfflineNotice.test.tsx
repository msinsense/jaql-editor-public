import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAppStore } from '@/store/app-store';
import { OfflineNotice } from './OfflineNotice';

const initialState = useAppStore.getState();

beforeEach(() => {
  useAppStore.setState(initialState, true);
});

describe('OfflineNotice', () => {
  it('switches the app to offline mode', async () => {
    render(<OfflineNotice />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Work offline' }));
    expect(useAppStore.getState().mode).toBe('offline');
  });
});
