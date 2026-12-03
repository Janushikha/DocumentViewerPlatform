import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('loads and displays the document catalogue from the API', async () => {
    const documents = [
      {
        id: 'sample-guide',
        title: 'Sample Guide',
        format: 'pdf',
        mimeType: 'application/pdf',
        category: 'pdf',
      },
    ];
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ documents }), { status: 200 }),
        ),
    );

    render(<App />);

    expect(screen.getByRole('status').textContent).toContain(
      'Loading documents',
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: 'Sample Guide' }),
      ).toBeTruthy();
    });
    expect(screen.getByText('1 document')).toBeTruthy();
  });

  it('shows a retry action when the catalogue request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('API unavailable')),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain(
        'API unavailable',
      );
    });
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
