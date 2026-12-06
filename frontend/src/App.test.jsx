import { render, screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('an API with no checks yet says so instead of DOWN', async () => {
    fakeBackend([{ id: 3, name: 'Brand new', url: 'https://new.example.com' }]);
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: /^Brand new/ }));

    const panel = await screen.findByRole('dialog', { name: 'Brand new' });
    expect(within(panel).getByText('Not checked yet')).toBeInTheDocument();
    expect(within(panel).queryByText('DOWN')).not.toBeInTheDocument();
    expect(within(panel).queryByText('0ms')).not.toBeInTheDocument();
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
});

describe('waking up the server', () => {
  const WAKING = /Waking up the server \(free hosting\), this can take up to a minute/;

  // The free host sleeps when idle: until `wakeAfterMs` has passed, every request fails.
  function sleepingBackend(wakeAfterMs) {
    const wakesAt = Date.now() + wakeAfterMs;
    const asleep = () => Date.now() < wakesAt;
    fakeBackend();
    server.use(
      http.get(`${API_URL}/api/services`, () => (asleep() ? HttpResponse.error() : undefined)),
      http.get(`${API_URL}/health`, () =>
        asleep() ? HttpResponse.error() : HttpResponse.json({ success: true, status: 'healthy' })
      )
    );
  }

  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('shows a waking-up message while the backend is unreachable, and hides it once it answers', async () => {
    sleepingBackend(30_000);
    render(<App />);

    expect(await screen.findByRole('status')).toHaveTextContent(WAKING);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(31_000);

    expect(await screen.findByRole('button', { name: /^Auth Service/ })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows the message while the backend is slow to answer, and hides it once it does', async () => {
    fakeBackend();
    server.use(
      http.get(`${API_URL}/api/services`, async () => {
        await delay(20_000);
        return HttpResponse.json({ success: true, data: services });
      })
    );
    render(<App />);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(9_000);
    expect(screen.getByRole('status')).toHaveTextContent(WAKING);

    await vi.advanceTimersByTimeAsync(11_000);
    expect(await screen.findByRole('button', { name: /^Auth Service/ })).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('gives up after about 90 seconds with an error and a retry button that tries again', async () => {
    sleepingBackend(10 * 60_000);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<App />);
    expect(await screen.findByRole('status')).toHaveTextContent(WAKING);

    await vi.advanceTimersByTimeAsync(80_000);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await vi.advanceTimersByTimeAsync(11_000);
    const error = await screen.findByRole('alert');
    expect(error).toHaveTextContent('Could not reach the server');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    fakeBackend();
    await user.click(within(error).getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('button', { name: /^Auth Service/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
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

async function addApi(user, name, url) {
  await user.click(screen.getByRole('button', { name: 'Add API' }));
  await user.type(screen.getByPlaceholderText('e.g. User Auth Service'), name);
  await user.type(screen.getByPlaceholderText('https://api.example.com/v1/health'), url);
  await submitAddForm(user);
}

function addForm() {
  return screen.queryByPlaceholderText('e.g. User Auth Service')?.closest('form') ?? null;
}

async function submitAddForm(user) {
  await user.click(within(addForm()).getByRole('button', { name: 'Add API' }));
}

async function enterAdminKey(user, key) {
  const keyDialog = await screen.findByRole('dialog', { name: 'Admin key' });
  await user.type(within(keyDialog).getByLabelText('Admin key'), key);
  await user.click(within(keyDialog).getByRole('button', { name: 'Continue' }));
}

// A fake create endpoint that refuses URLs already in `list`, like the real backend.
function fakeCreate(list) {
  server.use(
    http.post(`${API_URL}/api/services`, async ({ request }) => {
      const { name, url } = await request.json();
      if (list.some((s) => s.url === url)) {
        return HttpResponse.json({ success: false, error: `Service with url ${url} already exists` }, { status: 409 });
      }
      list.push({ id: 100 + list.length, name, url });
      return HttpResponse.json({ success: true, data: list.at(-1) }, { status: 201 });
    })
  );
}

describe('adding an API', () => {
  it('shows a duplicate-URL error in the form, keeps it open, and closes once corrected', async () => {
    const list = [...services];
    fakeBackend(list);
    fakeCreate(list);
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('button', { name: /^Auth Service/ });

    await addApi(user, 'Auth copy', 'https://auth.example.com/health');
    await enterAdminKey(user, 'secret-key');

    expect(await within(addForm()).findByRole('alert')).toHaveTextContent(
      'Service with url https://auth.example.com/health already exists'
    );
    expect(screen.getByPlaceholderText('e.g. User Auth Service')).toHaveValue('Auth copy');

    const urlInput = screen.getByPlaceholderText('https://api.example.com/v1/health');
    await user.clear(urlInput);
    await user.type(urlInput, 'https://auth-copy.example.com/health');
    await submitAddForm(user);

    const card = await screen.findByRole('button', { name: /^Auth copy/ });
    expect(addForm()).not.toBeInTheDocument();
    expect(card).toHaveTextContent('Not checked yet');
  });

  it('shows a validation error from the backend in the form and keeps it open', async () => {
    fakeBackend([]);
    server.use(
      http.post(`${API_URL}/api/services`, () =>
        HttpResponse.json({ success: false, error: 'url must be a valid URL' }, { status: 400 })
      )
    );
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No APIs registered');

    await addApi(user, 'Broken', 'https://bad host');
    await enterAdminKey(user, 'secret-key');

    expect(await within(addForm()).findByRole('alert')).toHaveTextContent('url must be a valid URL');
    expect(screen.getByPlaceholderText('https://api.example.com/v1/health')).toHaveValue('https://bad host');
  });

  it('keeps the form open when the admin key is rejected and the owner cancels', async () => {
    fakeBackend([]);
    server.use(
      http.post(`${API_URL}/api/services`, () =>
        HttpResponse.json({ success: false, error: 'A valid admin key is required' }, { status: 401 })
      )
    );
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No APIs registered');

    await addApi(user, 'New', 'https://new.example.com');
    await enterAdminKey(user, 'wrong-key');
    const askedAgain = await screen.findByRole('dialog', { name: 'Admin key' });
    expect(within(askedAgain).getByRole('alert')).toHaveTextContent('A valid admin key is required');
    await user.click(within(askedAgain).getByRole('button', { name: 'Cancel' }));

    expect(await within(addForm()).findByRole('alert')).toHaveTextContent('A valid admin key is required');
    expect(screen.getByPlaceholderText('e.g. User Auth Service')).toHaveValue('New');
  });
});

describe('redirect warning', () => {
  it('after adding a URL that redirects, the form warns and suggests the final URL', async () => {
    const list = [];
    fakeBackend(list);
    server.use(
      http.post(`${API_URL}/api/services`, async ({ request }) => {
        const { name, url } = await request.json();
        list.push({ id: 100, name, url });
        return HttpResponse.json(
          { success: true, data: { ...list[0], redirectsTo: 'https://new.example.com/v2/health' } },
          { status: 201 }
        );
      })
    );
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('No APIs registered');

    await addApi(user, 'Moved', 'https://old.example.com/health');
    await enterAdminKey(user, 'secret-key');

    expect(await screen.findByRole('button', { name: /^Moved/ })).toBeInTheDocument();
    const warning = await within(addForm()).findByRole('status');
    expect(warning).toHaveTextContent('https://new.example.com/v2/health');
    expect(warning).toHaveTextContent(/redirect/i);

    await user.click(within(addForm()).getByRole('button', { name: 'Done' }));
    expect(addForm()).not.toBeInTheDocument();
  });
});

describe('admin key', () => {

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
