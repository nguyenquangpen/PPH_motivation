import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { AppRoutes } from '../src/App';
import { Modal, QueryView } from '../src/components/ui';
import { mockFetch, renderWithProviders, settingsHandler } from './helpers';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && <Modal title="Demo dialog" onClose={() => setOpen(false)}><input aria-label="Field" /></Modal>}
    </>
  );
}

describe('Modal accessibility', () => {
  it('is a labelled modal dialog, moves focus in, closes on Escape and returns focus to the opener', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Open' });
    await userEvent.click(opener);
    const dlg = screen.getByRole('dialog', { name: 'Demo dialog' });
    expect(dlg).toHaveAttribute('aria-modal', 'true');
    expect(dlg.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe('Layout landmarks', () => {
  it('has a skip link, a Main navigation, one main landmark and one h1', async () => {
    mockFetch(settingsHandler);
    renderWithProviders(<AppRoutes />, '/rewards');
    expect(screen.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});

function Probe({ fail }: { fail: boolean }) {
  const q = useQuery({ queryKey: ['probe', fail], queryFn: async () => { if (fail) throw new Error('boom'); return 'ok'; }, retry: false });
  return <QueryView q={q}>{(d) => <p>{d}</p>}</QueryView>;
}

describe('Loading and error states', () => {
  it('shows a polite loading status while pending and an error card with Retry on failure', async () => {
    const client = new QueryClient();
    render(<QueryClientProvider client={client}><Probe fail /></QueryClientProvider>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(await screen.findByRole('alert')).toHaveTextContent('boom');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
