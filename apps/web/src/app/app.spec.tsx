import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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

  it('opens a text preview, retries failed content, and returns to the catalogue', async () => {
    const document = {
      id: 'sample-notes',
      title: 'Sample Notes',
      format: 'txt',
      mimeType: 'text/plain',
      category: 'text',
    };
    const fetchDocument = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ documents: [document] }))
      .mockResolvedValueOnce(
        Response.json({ ...document, policy: { access: 'read-only' } }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(
        Response.json({ ...document, policy: { access: 'read-only' } }),
      )
      .mockResolvedValueOnce(new Response('Controlled sample text'));
    vi.stubGlobal('fetch', fetchDocument);

    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Preview Sample Notes' }),
    );

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Could not load the text preview.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('Controlled sample text')).toBeTruthy();
    expect(screen.getByText('read-only')).toBeTruthy();
    expect(fetchDocument.mock.calls[1]?.[0]).toMatch(
      /\/api\/documents\/sample-notes$/,
    );
    expect(fetchDocument.mock.calls[4]?.[0]).toMatch(
      /\/api\/documents\/sample-notes\/content$/,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back to catalogue' }));
    expect(
      screen.getByRole('heading', { name: 'Sample documents' }),
    ).toBeTruthy();
  });

  it('shows a clear state for Office documents without loading preview bytes', async () => {
    const document = {
      id: 'sample-guide',
      title: 'Sample Guide',
      format: 'docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      category: 'office',
    };
    const fetchDocument = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ documents: [document] }))
      .mockResolvedValueOnce(
        Response.json({ ...document, policy: { access: 'read-only' } }),
      );
    vi.stubGlobal('fetch', fetchDocument);

    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Preview Sample Guide' }),
    );
    expect(
      await screen.findByText('Office previews are not available yet.'),
    ).toBeTruthy();
    expect(fetchDocument).toHaveBeenCalledTimes(2);
  });
});
