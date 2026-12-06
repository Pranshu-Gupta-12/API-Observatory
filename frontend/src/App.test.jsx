import { render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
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

function fakeBackend() {
  server.use(
    http.get(`${API_URL}/api/services`, () =>
      HttpResponse.json({ success: true, data: services })
    ),
    http.get(`${API_URL}/api/services/:id/logs`, ({ params }) =>
      HttpResponse.json({
        success: true,
        data: {
          logs: logsByService[params.id],
          pagination: { page: 1, limit: 50, totalCount: logsByService[params.id].length, totalPages: 1 },
          analytics: analyticsByService[params.id],
        },
      })
    )
  );
}

function metric(label) {
  return within(screen.getByText(label).parentElement).getByText(/./, { selector: 'p + p' });
}

describe('dashboard', () => {
  it('shows totals and one card per API from the backend', async () => {
    fakeBackend();
    render(<App />);

    expect(await screen.findByRole('button', { name: /Auth Service/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Payments/ })).toBeInTheDocument();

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

    await user.click(await screen.findByRole('button', { name: /Payments/ }));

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
