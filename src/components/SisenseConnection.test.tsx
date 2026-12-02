import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '@/store/app-store';
import { SisenseConnection } from './SisenseConnection';

type OnError = (error: Error) => ReactNode;

const { capturedOnError, capturedProps } = vi.hoisted(() => ({
  capturedOnError: { current: null as OnError | null },
  capturedProps: { current: {} as Record<string, unknown> },
}));

vi.mock('@sisense/sdk-ui', () => ({
  SisenseContextProvider: (props: { children: ReactNode; onError: OnError }) => {
    const { children, onError } = props;
    capturedOnError.current = onError;
    capturedProps.current = props;
    return children;
  },
}));

const initialState = useAppStore.getState();
const connection = { url: 'https://sisense.example.com', token: 'tok' };

beforeEach(() => {
  useAppStore.setState(initialState, true);
  capturedOnError.current = null;
});

describe('SisenseConnection', () => {
  it('passes the instance URL and token to the provider', () => {
    render(<SisenseConnection connection={connection}>x</SisenseConnection>);
    expect(capturedProps.current).toMatchObject({ url: connection.url, token: 'tok' });
  });

  it('renders children normally when there is no error', () => {
    render(
      <SisenseConnection connection={connection}>
        <p>App content</p>
      </SisenseConnection>,
    );

    expect(screen.getByText('App content')).toBeInTheDocument();
  });

  it('shows a minimal error card with the message, instead of the SDK default full-page box', () => {
    render(
      <SisenseConnection connection={connection}>
        <p>App content</p>
      </SisenseConnection>,
    );

    // biome-ignore lint/style/noNonNullAssertion: set by the mocked provider on render
    const node = capturedOnError.current!(new Error('Network error. Check browser console.'));
    render(node as ReactElement);

    expect(screen.getByText('Connection error')).toBeInTheDocument();
    expect(screen.getByText('Network error. Check browser console.')).toBeInTheDocument();
  });

  it('lets the user go back to the connection screen from the error card', async () => {
    const user = userEvent.setup();
    useAppStore.getState().connect(connection);
    render(
      <SisenseConnection connection={connection}>
        <p>App content</p>
      </SisenseConnection>,
    );

    // biome-ignore lint/style/noNonNullAssertion: set by the mocked provider on render
    const node = capturedOnError.current!(new Error('boom'));
    render(node as ReactElement);

    await user.click(screen.getByRole('button', { name: 'Back to connection screen' }));

    expect(useAppStore.getState().connection).toBeNull();
    expect(useAppStore.getState().step).toBe('connect');
  });
});
