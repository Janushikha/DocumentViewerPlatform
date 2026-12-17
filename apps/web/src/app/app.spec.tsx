import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { OnlyOfficeConfigResponse } from '@org/shared-types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './app';

vi.mock('@onlyoffice/document-editor-react', () => ({
  DocumentEditor: ({
    config,
    onLoadComponentError,
  }: {
    config: OnlyOfficeConfigResponse['config'] & {
      events: { onDocumentReady: () => void };
    };
    onLoadComponentError: () => void;
  }) => (
    <div>
      <p>Office editor in {config.editorConfig.mode} mode</p>
      <button type="button" onClick={onLoadComponentError}>
        Simulate Office outage
      </button>
      <button type="button" onClick={config.events.onDocumentReady}>
        Simulate Office ready
      </button>
    </div>
  ),
}));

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

  it('opens a read-only Office preview and retries after a viewer outage', async () => {
    const document = {
      id: 'sample-guide',
      title: 'Sample Guide',
      format: 'docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      category: 'office',
    };
    const details = { ...document, policy: { access: 'read-only' } };
    const onlyOffice: OnlyOfficeConfigResponse = {
      documentServerUrl: 'http://localhost:8080',
      config: {
        documentType: 'word',
        document: {
          fileType: 'docx',
          key: 'sample-guide',
          title: 'Sample Guide',
          url: 'http://api:3000/api/documents/sample-guide/onlyoffice-content',
          permissions: { edit: false },
        },
        editorConfig: { mode: 'view' },
        token: 'test-editor-token',
      },
    };
    const fetchDocument = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ documents: [document] }))
      .mockResolvedValueOnce(Response.json(details))
      .mockResolvedValueOnce(Response.json(onlyOffice))
      .mockResolvedValueOnce(Response.json(details))
      .mockResolvedValueOnce(Response.json(onlyOffice));
    vi.stubGlobal('fetch', fetchDocument);

    render(<App />);
    fireEvent.click(
      await screen.findByRole('button', { name: 'Preview Sample Guide' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Simulate Office outage' }),
    );
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Check that ONLYOFFICE is running',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Simulate Office ready' }),
    );
    expect(screen.getByText('Office editor in view mode')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(fetchDocument.mock.calls[4]?.[0]).toMatch(
      /\/api\/documents\/sample-guide\/onlyoffice-config$/,
    );
  });
});
