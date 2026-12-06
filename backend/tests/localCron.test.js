// Monitoring runs in the Cloudflare Worker. The Express cron is a local-development
// convenience that must stay off unless ENABLE_LOCAL_CRON=true is set explicitly.
const ORIGINAL = process.env.ENABLE_LOCAL_CRON;

function loadMonitorCron(flagValue) {
  if (flagValue === undefined) {
    delete process.env.ENABLE_LOCAL_CRON;
  } else {
    process.env.ENABLE_LOCAL_CRON = flagValue;
  }
  let monitorCron;
  jest.isolateModules(() => {
    monitorCron = require('../src/jobs/monitor.cron');
  });
  return monitorCron;
}

afterEach(() => {
  if (ORIGINAL === undefined) {
    delete process.env.ENABLE_LOCAL_CRON;
  } else {
    process.env.ENABLE_LOCAL_CRON = ORIGINAL;
  }
});

test('the local cron does not start when ENABLE_LOCAL_CRON is not set', () => {
  const { startLocalCronIfEnabled } = loadMonitorCron(undefined);

  expect(startLocalCronIfEnabled()).toBeNull();
});

test.each(['false', '0', ''])('the local cron does not start when ENABLE_LOCAL_CRON is "%s"', (value) => {
  const { startLocalCronIfEnabled } = loadMonitorCron(value);

  expect(startLocalCronIfEnabled()).toBeNull();
});

test('the local cron starts when ENABLE_LOCAL_CRON is "true"', () => {
  const { startLocalCronIfEnabled, stopMonitoringCron } = loadMonitorCron('true');

  const task = startLocalCronIfEnabled();
  stopMonitoringCron();

  expect(task).not.toBeNull();
});
