import { setupServer } from 'msw/node';

// Fake backend at the network level. Each test registers its own handlers
// with server.use(...), so the real API client and components run unchanged.
export const server = setupServer();

export const API_URL = 'http://localhost:3000';
