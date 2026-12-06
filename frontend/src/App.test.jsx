import { render, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import App from './App';
import { API_URL, server } from './test/server';

const minutesAgo = (n) => new Date(Date.now() - n * 60 * 1000).toISOString();

const services = [
  { id: 1, name: 'Auth Service', url: 'https://auth.example.com/health' },
  { id: 2, name: 'Payments', url: 'https://pay.example.com/health' },
];

const logsByService = {
  1: [
    { id: 11, service_id: 1, status_code: 200, response_time_ms: 120, uptime_status: 'UP', error_message: null, created_at: minutesAgo(1) },
    { id: 12, service_id: 1, status_code: 200, response_time_ms: 140, uptime_status: 'UP', error_message: null, created_at: minutesAgo(16) },
  ],
  2: [
    { id: 21, service_id: 2, status_code: 503, response_time_ms: 880, uptime_status: 'DOWN', error_message: 'HTTP 503', created_at: minutesAgo(2) },
  ],
};

const analyticsByService = {
  1: { latestStatus: 'UP', latestStatusCode: 200, avgResponseTimeMs: 130, lastSuccessfulCheck: minutesAgo(1), lastFailedCheck: null, uptimePercentage24h: 100 },
  2: { latestStatus: 'DOWN', latestStatusCode: 503, avgResponseTimeMs: 880, lastSuccessfulCheck: null, lastFailedCheck: minutesAgo(2), uptimePercentage24h: 87.5 },
};

function fakeBackend(list = services) {
  server.use(
    http.get(`${API_URL}/api/services`, () =>
      HttpResponse.json({ success: true, data: list })
    ),
    http.get(`${API_URL}/api/services/:id/logs`, ({ params }) => {
      const logs = logsByService[params.id] ?? [];
      return HttpResponse.json({
        success: true,
        data: {
          logs,
          pagination: { page: 1, limit: 50, totalCount: logs.length, totalPages: logs.length ? 1 : 0 },
          analytics: analyticsByService[params.id] ?? null,
        },
      });
    })
  );
}

function metric(label) {
  return within(screen.getByText(label).parentElement).getByText(/./, { selector: 'p + p' });
}

describe('dashboard', () => {
  it('shows totals and one card per API from the backend', async () => {
    fakeBackend();
    render(<App />);

    expect(await screen.findByRole('button', { name: /^Auth Service/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Payments/ })).toBeInTheDocument();

    expect(await screen.findByText('1/2 operational')).toBeInTheDocument();
    expect(metric('Total APIs')).toHaveTextContent('2');
    expect(metric('Operational')).toHaveTextContent('1');
    expect(metric('Degraded')).toHaveTextContent('1');
  });
});

describe('API details', () => {
  it('opening an API shows its logs and analytics', async () => {
    fakeBackend();
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Payments/ }));

    const panel = await screen.findByRole('dialog', { name: 'Payments' });
    const logRow = within(panel).getByText('503').closest('.rounded-lg');
    expect(logRow).toHaveTextContent('880ms');
    expect(logRow).toHaveTextContent('2m ago');
    expect(within(panel).getByText('87.5%')).toBeInTheDocument();
    expect(within(panel).getByText('Uptime (24h)')).toBeInTheDocument();
  });
});

describe('errors', () => {
  it('shows the backend error message when a request fails', async () => {
    server.use(
      http.get(`${API_URL}/api/services`, () =>
        HttpResponse.json({ success: false, error: 'Database unavailable' }, { status: 500 })
      )
    );
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
  });

  it('shows a readable message when the backend cannot be reached', async () => {
    server.use(http.get(`${API_URL}/api/services`, () => HttpResponse.error()));
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server');
  });
});

describe('deleting an API', () => {
  it('asks for confirmation, then deletes it with the admin key', async () => {
    const remaining = [...services];
    const deleteRequests = [];
    fakeBackend(remaining);
    server.use(
      http.delete(`${API_URL}/api/services/:id`, ({ request, params }) => {
        deleteRequests.push({ id: params.id, key: request.headers.get('X-Admin-Key') });
        remaining.splice(remaining.findIndex((s) => String(s.id) === params.id), 1);
        return HttpResponse.json({ success: true });
      })
    );
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Delete Auth Service' }));
    const confirm = screen.getByRole('dialog', { name: 'Delete Auth Service?' });
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Delete Auth Service?' })).not.toBeInTheDocument();
    expect(deleteRequests).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Delete Auth Service' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Delete Auth Service?' })).getByRole('button', { name: 'Delete' }));
    const keyDialog = await screen.findByRole('dialog', { name: 'Admin key' });
    await user.type(within(keyDialog).getByLabelText('Admin key'), 'secret-key');
    await user.click(within(keyDialog).getByRole('button', { name: 'Continue' }));

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Auth Service/ })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: /^Payments/ })).toBeInTheDocument();
    expect(deleteRequests).toEqual([{ id: '1', key: 'secret-key' }]);
  });
});

describe('admin key', () => {
  async function addApi(user, name, url) {
    await user.click(screen.getByRole('button', { name: 'Add API' }));
    await user.type(screen.getByPlaceholderText('e.g. User Auth Service'), name);
    await user.type(screen.getByPlaceholderText('https://api.example.com/v1/health'), url);
    const form = screen.getByPlaceholderText('e.g. User Auth Service').closest('form');
    await user.click(within(form).getByRole('button', { name: 'Add API' }));
  }

  it('is asked for on the first add and remembered after that, even after a reload', async () => {
    const list = [];
    const createRequests = [];
    fakeBackend(list);
    server.use(
      http.post(`${API_URL}/api/services`, async ({ request }) => {
        const { name, url } = await request.json();
        createRequests.push({ name, key: request.headers.get('X-Admin-Key') });
        list.push({ id: 100 + list.length, name, url });
        return HttpResponse.json({ success: true, data: list.at(-1) }, { status: 201 });
      })
    );
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    await addApi(user, 'First', 'https://first.example.com');
    const keyDialog = await screen.findByRole('dialog', { name: 'Admin key' });
    await user.type(within(keyDialog).getByLabelText('Admin key'), 'secret-key');
    await user.click(within(keyDialog).getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('button', { name: /^First/ })).toBeInTheDocument();

    await addApi(user, 'Second', 'https://second.example.com');
    expect(await screen.findByRole('button', { name: /^Second/ })).toBeInTheDocument();

    // Simulate a page reload: fresh modules (nothing kept in memory), same browser storage.
    unmount();
    vi.resetModules();
    const { default: ReloadedApp } = await import('./App');
    render(<ReloadedApp />);
    await addApi(user, 'Third', 'https://third.example.com');
    expect(await screen.findByRole('button', { name: /^Third/ })).toBeInTheDocument();

    expect(screen.queryByRole('dialog', { name: 'Admin key' })).not.toBeInTheDocument();
    expect(createRequests).toEqual([
      { name: 'First', key: 'secret-key' },
      { name: 'Second', key: 'secret-key' },
      { name: 'Third', key: 'secret-key' },
    ]);
  });

  it('is forgotten when the backend rejects it, and asked for again', async () => {
    const remaining = [...services];
    const deleteKeys = [];
    fakeBackend(remaining);
    server.use(
      http.delete(`${API_URL}/api/services/:id`, ({ request, params }) => {
        const key = request.headers.get('X-Admin-Key');
        deleteKeys.push(key);
        if (key !== 'right-key') {
          return HttpResponse.json({ success: false, error: 'A valid admin key is required' }, { status: 401 });
        }
        remaining.splice(remaining.findIndex((s) => String(s.id) === params.id), 1);
        return HttpResponse.json({ success: true });
      })
    );
    const user = userEvent.setup();
    const { unmount } = render(<App />);

    async function deleteApi(name) {
      await user.click(await screen.findByRole('button', { name: `Delete ${name}` }));
      await user.click(within(screen.getByRole('dialog', { name: `Delete ${name}?` })).getByRole('button', { name: 'Delete' }));
    }
    async function enterKey(key) {
      const keyDialog = await screen.findByRole('dialog', { name: 'Admin key' });
      await user.type(within(keyDialog).getByLabelText('Admin key'), key);
      await user.click(within(keyDialog).getByRole('button', { name: 'Continue' }));
    }

    await deleteApi('Auth Service');
    await enterKey('wrong-key');
    expect(await screen.findByRole('alert')).toHaveTextContent('A valid admin key is required');
    const askedAgain = await screen.findByRole('dialog', { name: 'Admin key' });
    await user.click(within(askedAgain).getByRole('button', { name: 'Cancel' }));

    // After a reload the rejected key is gone, so the next delete asks for a key instead of resending it.
    unmount();
    vi.resetModules();
    const { default: ReloadedApp } = await import('./App');
    render(<ReloadedApp />);
    await deleteApi('Auth Service');
    await enterKey('right-key');

    await waitFor(() => expect(screen.queryByRole('button', { name: /^Auth Service/ })).not.toBeInTheDocument());
    expect(deleteKeys).toEqual(['wrong-key', 'right-key']);
  });
});
