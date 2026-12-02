import http from 'k6/http';
import { check, sleep } from 'k6';

// Grafana k6 Open-Source Load Test (https://k6.io/open-source/)
// Run: k6 run tests/load/k6_smoke.js
export const options = {
  stages: [
    { duration: '15s', target: 50 },
    { duration: '30s', target: 250 },
    { duration: '20s', target: 1000 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1500'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'https://globetrotter-gateway.pages.dev';

export default function () {
  const resHome = http.get(`${BASE_URL}/`);
  check(resHome, { 'home is 200': (r) => r.status === 200 });

  const resStates = http.get(`${BASE_URL}/api/circuits/states`, {
    headers: { Origin: BASE_URL },
  });
  check(resStates, {
    'states 200': (r) => r.status === 200,
    'states has AP': (r) => r.body.includes('Andhra Pradesh'),
  });

  sleep(1);
}
