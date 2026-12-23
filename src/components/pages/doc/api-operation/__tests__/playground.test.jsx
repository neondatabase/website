import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import { CodeTabsContext } from 'contexts/code-tabs-context';

import OperationDoc from '../operation-doc';

function renderWithCodeTabs(ui) {
  const Wrapper = () => {
    const [activeTab, setActiveTab] = useState(null);
    return (
      <CodeTabsContext.Provider value={{ activeTab, setActiveTab }}>{ui}</CodeTabsContext.Provider>
    );
  };
  return render(<Wrapper />);
}

vi.mock('lib/shiki', () => ({
  default: vi.fn(async () => ''),
}));

vi.mock('hooks/use-copy-to-clipboard', () => ({
  default: () => ({
    isCopied: false,
    handleCopy: vi.fn(),
  }),
}));

const operation = {
  operationId: 'createProject',
  method: 'POST',
  path: '/projects',
  parameters: [{ name: 'org_id', in: 'query', type: 'string', required: false }],
  requestBody: {
    required: false,
    requiredFields: [],
    sections: null,
    labels: {},
    seed: { 'project.name': 'initial-db' },
  },
  examples: {
    curl: 'curl "https://console.neon.tech/api/v2/projects" -X POST',
    typescript: "import { createNeonClient } from '@neon/sdk';",
  },
  cli: {
    command: 'neon projects create',
    positionals: [],
    flags: [
      {
        name: 'name',
        type: 'string',
        required: false,
        apiEquiv: 'project.name',
        apiEquivIn: 'body',
      },
    ],
  },
  mcp: {
    tool: 'create_project',
    arguments: [{ name: 'name', required: false }],
  },
  response: {
    status: '201',
    descriptionHtml: '<p>Created.</p>',
    example: { project: { id: 'proj-1' } },
  },
  errors: [],
};

const bodyTree = [
  {
    key: 'project',
    type: 'object',
    required: false,
    children: [
      {
        key: 'name',
        type: 'string',
        required: true,
        minLength: 2,
      },
    ],
  },
];

const respTree = [{ key: 'project', type: 'object', children: [{ key: 'id', type: 'string' }] }];

describe('OperationDoc Interactive Playground', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('defaults to read-only Docs mode and toggles into Try It mode', () => {
    renderWithCodeTabs(
      <OperationDoc operation={operation} bodyTree={bodyTree} respTree={respTree} />
    );

    expect(screen.getByRole('button', { name: 'Docs' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Try It' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByPlaceholderText(/Paste Neon API key/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try It' }));

    expect(screen.getByRole('button', { name: 'Try It' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByPlaceholderText(/Paste Neon API key/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send Request' })).toBeInTheDocument();
  });

  it('updates curl, CLI, SDK, and MCP snippets live when editing fields and supports Reset', () => {
    renderWithCodeTabs(
      <OperationDoc operation={operation} bodyTree={bodyTree} respTree={respTree} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Try It' }));

    // Expand nested `project` field in Request body
    fireEvent.click(screen.getByRole('button', { name: /Toggle project field/i }));

    const nameInput = screen.getByPlaceholderText('Enter name');
    fireEvent.change(nameInput, { target: { value: 'acme-prod' } });

    expect(screen.getAllByText(/acme-prod/).length).toBeGreaterThan(0);

    // Switch to CLI tab and verify live CLI update
    fireEvent.click(screen.getByRole('button', { name: 'CLI' }));
    expect(screen.getByText(/--name acme-prod/)).toBeInTheDocument();

    // Reset back to seed
    fireEvent.click(screen.getByRole('button', { name: 'Reset to example' }));
    expect(screen.getByPlaceholderText('Enter name')).toHaveValue('initial-db');
  });

  it('validates fields and requires mutating-method confirmation before executing fetch', async () => {
    global.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      statusText: 'Created',
      headers: {
        get: (h) => (h === 'x-request-id' ? 'req_test_123' : null),
      },
      text: async () => JSON.stringify({ project: { id: 'proj-live-99' } }),
    });

    renderWithCodeTabs(
      <OperationDoc operation={operation} bodyTree={bodyTree} respTree={respTree} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try It' }));

    fireEvent.change(screen.getByPlaceholderText(/Paste Neon API key/i), {
      target: { value: 'napi_test_token' },
    });

    // First click on POST triggers confirmation
    fireEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    expect(global.fetch).not.toHaveBeenCalled();

    const confirmBtn = screen.getByRole('button', { name: 'Confirm POST request' });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    const [calledUrl, calledOptions] = global.fetch.mock.calls[0];
    expect(calledUrl).toBe('https://console.neon.tech/api/v2/projects');
    expect(calledOptions.method).toBe('POST');
    expect(calledOptions.headers.Authorization).toBe('Bearer napi_test_token');

    await waitFor(() => {
      expect(screen.getByText('201 Created')).toBeInTheDocument();
      expect(screen.getByText(/req_test_123/)).toBeInTheDocument();
      expect(screen.getByText(/"proj-live-99"/)).toBeInTheDocument();
    });
  });

  it('shows a helpful CORS / network fallback with curl copy when fetch rejects', async () => {
    global.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    renderWithCodeTabs(
      <OperationDoc operation={operation} bodyTree={bodyTree} respTree={respTree} />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try It' }));

    fireEvent.click(screen.getByRole('button', { name: 'Send Request' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm POST request' }));

    await waitFor(() => {
      expect(screen.getByText('Failed to fetch')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Copy curl command' })).toBeInTheDocument();
    });
  });
});
