import { createApp, closeDatabase } from '../src/app.js';

const app = createApp();
const server = app.listen(0);
const base = `http://127.0.0.1:${server.address().port}/api`;

async function request(path, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(options.headers ?? {})
    }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${options.method ?? 'GET'} ${path} failed ${response.status}: ${JSON.stringify(body)}`);
  }
  return body;
}

try {
  await request('/health');

  const ownerLogin = await request('/auth/owner/login', {
    method: 'POST',
    body: JSON.stringify({ account: 'owner001', password: '123456' })
  });

  const staffLogin = await request('/auth/staff/login', {
    method: 'POST',
    body: JSON.stringify({ account: 'staff001', password: '123456' })
  });

  const repair = await request('/owner/repairs', {
    method: 'POST',
    headers: { authorization: `Bearer ${ownerLogin.token}` },
    body: JSON.stringify({
      order_type: '报修',
      category: '公共设施',
      description: `冒烟测试报修 ${Date.now()}`,
      address: '幸福小区 3 栋 1201'
    })
  });

  const updated = await request(`/staff/repairs/${repair.id}`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${staffLogin.token}` },
    body: JSON.stringify({
      status: '已完成',
      handling_note: '冒烟测试处理完成',
      version: repair.version
    })
  });

  await request('/owner/evaluations', {
    method: 'POST',
    headers: { authorization: `Bearer ${ownerLogin.token}` },
    body: JSON.stringify({
      target_type: 'repair',
      target_id: updated.id,
      score: 5,
      content: '处理及时'
    })
  });

  const notices = await request('/notices', {
    headers: { authorization: `Bearer ${ownerLogin.token}` }
  });

  if (!Array.isArray(notices)) {
    throw new Error('notices response is not an array');
  }

  console.log('API smoke test passed.');
} finally {
  server.close();
  await closeDatabase();
}

