import test from 'node:test';
import assert from 'node:assert/strict';
import { makeD1 } from './helpers/d1.js';
import {
  DEFAULT_HOMEPAGE_LATENCY_NODES,
  normalizeHomepageLatencyNodes,
  normalizeHomepageLatencyOverrides,
  resolveHomepageLatencyNodes
} from '../src/utils/latencyConfig.js';
import {
  clearAppearanceSettingsCache,
  clearSiteSettingsCache,
  loadSiteSettings,
  saveSettings
} from '../src/utils/settings.js';
import { AdminController } from '../src/handlers/AdminController.js';
import { DashboardController } from '../src/handlers/DashboardController.js';
import { ServerlessMonitorApp } from '../src/app.js';
import { generateToken } from '../src/middleware/auth.js';
import { writeServer } from '../src/database/ServerRepository.js';

const secret = 'latency-config-test-jwt-secret-123456';

test('homepage latency node normalization preserves order, deduplicates and supports empty selection', () => {
  assert.deepEqual(normalizeHomepageLatencyNodes(undefined), [...DEFAULT_HOMEPAGE_LATENCY_NODES]);
  assert.deepEqual(normalizeHomepageLatencyNodes(null), [...DEFAULT_HOMEPAGE_LATENCY_NODES]);
  assert.deepEqual(normalizeHomepageLatencyNodes([]), []);
  assert.deepEqual(
    normalizeHomepageLatencyNodes(['node_2', 'ct', 'node_2', 'invalid', 'node_1', 'bd']),
    ['node_2', 'ct', 'node_1', 'bd']
  );
  assert.deepEqual(
    normalizeHomepageLatencyNodes(JSON.stringify(['node_1', 'node_2'])),
    ['node_1', 'node_2']
  );
});

test('homepage latency overrides sanitize invalid keys/values and resolve per-server precedence', () => {
  const overrides = normalizeHomepageLatencyOverrides({
    'server-a': ['node_1', 'node_2', 'node_1', 'bogus'],
    'server-empty': [],
    '__proto__': ['ct'],
    '   ': ['ct']
  });
  assert.deepEqual(overrides, { 'server-a': ['node_1', 'node_2'] });
  assert.equal(Object.prototype.hasOwnProperty.call(overrides, '__proto__'), false);

  const sysConfig = {
    homepage_latency_nodes: ['ct', 'cu', 'cm'],
    homepage_latency_overrides: overrides
  };
  assert.deepEqual(resolveHomepageLatencyNodes({ id: 'server-a' }, sysConfig), {
    nodes: ['node_1', 'node_2'],
    isOverride: true
  });
  assert.deepEqual(resolveHomepageLatencyNodes({ id: 'server-b' }, sysConfig), {
    nodes: ['ct', 'cu', 'cm'],
    isOverride: false
  });
});

test('saving homepage latency settings writes only settings.probes and keeps theme_options untouched', async () => {
  clearSiteSettingsCache();
  clearAppearanceSettingsCache();
  const db = makeD1({
    settings: {
      site_options: { jwt_secret: secret, username: 'admin', password: 'pbkdf2_sha256$hash', is_public: 'true' },
      appearance_options: {
        site_title: 'Monitor',
        theme_options: { enableHomepageMultiPing: true, homepageMultiPingTaskIds: [1, 2, 3], customThemeKey: 'keep' }
      }
    }
  });

  await loadSiteSettings(db, { forceRefresh: true });
  const beforeWrites = db.writes.length;
  await saveSettings(db, {
    homepage_latency_nodes: ['node_1', 'node_2', 'ct'],
    homepage_latency_overrides: { 'srv-1': ['node_2', 'node_1'] }
  });

  const writtenGroups = db.writes.slice(beforeWrites).filter(w => w.changes > 0).map(w => w.args[0]);
  assert.deepEqual(writtenGroups, ['settings.probes']);

  const storedTheme = JSON.parse(db.store.get('settings.theme'));
  assert.deepEqual(storedTheme.theme_options, {
    enableHomepageMultiPing: true,
    homepageMultiPingTaskIds: [1, 2, 3],
    customThemeKey: 'keep'
  });

  clearSiteSettingsCache();
  const reloaded = await loadSiteSettings(db, { forceRefresh: true });
  assert.deepEqual(reloaded.homepage_latency_nodes, ['node_1', 'node_2', 'ct']);
  assert.deepEqual(reloaded.homepage_latency_overrides, { 'srv-1': ['node_2', 'node_1'] });
});

test('/api/config and /api/servers expose homepage latency config while preserving third-party theme contracts', async () => {
  clearSiteSettingsCache();
  clearAppearanceSettingsCache();
  const themeOptions = {
    homepageMultiPingTaskIds: [1, 2, 3],
    homepagePingLineOverrides: { 'srv-1': { '0': 5 } }
  };
  const db = makeD1({
    settings: {
      site_options: {
        jwt_secret: secret,
        username: 'admin',
        password: 'pbkdf2_sha256$hash',
        is_public: 'true',
        show_three_net_details: 'true',
        custom_ct_name: '电信',
        node_1_name: 'CF',
        node_2_name: 'Google'
      },
      appearance_options: {
        site_title: 'Test Monitor',
        theme_options: themeOptions
      }
    }
  });

  const sys = await loadSiteSettings(db, { forceRefresh: true });
  const env = { DB: db, API_SECRET: 'test-api-secret' };
  const token = await generateToken(env, sys);

  await writeServer(db, {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'NanoVPS EU',
    custom_ct: '0',
    custom_cu: '0',
    custom_cm: '0',
    node_1: 'www.cloudflare.com',
    node_2: 'www.google.com'
  }, { create: true });

  // Save latency config via AdminController without passing appearance_options/theme_options
  const saveReq = new Request('https://monitor.test/admin/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      action: 'save_settings',
      settings: {
        show_three_net_details: 'true',
        node_1_name: 'Cloudflare',
        node_2_name: 'Google',
        homepage_latency_nodes: ['ct', 'cu', 'cm', 'node_1', 'node_2'],
        homepage_latency_overrides: {
          '11111111-1111-4111-8111-111111111111': ['node_1', 'node_2']
        }
      }
    })
  });
  const saveRes = await AdminController.handleAdminAPI(saveReq, env, sys);
  assert.equal(saveRes.status, 200);

  // Verify /api/config exposes additive latency fields and leaves theme_options intact
  const app = new ServerlessMonitorApp(env);
  const configRes = await app.fetch(new Request('https://monitor.test/api/config'));
  assert.equal(configRes.status, 200);
  const configJson = await configRes.json();
  assert.equal(configJson.node_1_name, 'Cloudflare');
  assert.equal(configJson.node_2_name, 'Google');
  assert.deepEqual(configJson.homepage_latency_nodes, ['ct', 'cu', 'cm', 'node_1', 'node_2']);
  assert.deepEqual(configJson.homepage_latency_overrides, {
    '11111111-1111-4111-8111-111111111111': ['node_1', 'node_2']
  });
  assert.deepEqual(configJson.theme_options, themeOptions);

  // Verify /api/servers sysConfig exposes node names + homepage latency config without breaking existing fields
  const serversRes = await DashboardController.handleServersAPI(
    new Request('https://monitor.test/api/servers'),
    env,
    await loadSiteSettings(db, { forceRefresh: true })
  );
  assert.equal(serversRes.status, 200);
  const serversJson = await serversRes.json();
  assert.equal(serversJson.sysConfig.show_three_net_details, true);
  assert.equal(serversJson.sysConfig.node_1_name, 'Cloudflare');
  assert.equal(serversJson.sysConfig.node_2_name, 'Google');
  assert.deepEqual(serversJson.sysConfig.homepage_latency_nodes, ['ct', 'cu', 'cm', 'node_1', 'node_2']);
  assert.deepEqual(serversJson.sysConfig.homepage_latency_overrides, {
    '11111111-1111-4111-8111-111111111111': ['node_1', 'node_2']
  });
});
