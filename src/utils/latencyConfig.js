// Shared with the browser; keep this module independent of Worker runtime APIs.
export const LATENCY_NODE_DEFS = Object.freeze([
  Object.freeze({
    key: 'ct',
    targetField: 'custom_ct',
    nameField: 'custom_ct_name',
    pingField: 'ping_ct',
    lossField: 'loss_ct',
    labelKey: 'pingCt',
    fallbackName: '电信',
    shortLabel: 'CT',
    defaultPlaceholder: 'gd-ct-dualstack.ip.zstaticcdn.com'
  }),
  Object.freeze({
    key: 'cu',
    targetField: 'custom_cu',
    nameField: 'custom_cu_name',
    pingField: 'ping_cu',
    lossField: 'loss_cu',
    labelKey: 'pingCu',
    fallbackName: '联通',
    shortLabel: 'CU',
    defaultPlaceholder: 'gd-cu-dualstack.ip.zstaticcdn.com'
  }),
  Object.freeze({
    key: 'cm',
    targetField: 'custom_cm',
    nameField: 'custom_cm_name',
    pingField: 'ping_cm',
    lossField: 'loss_cm',
    labelKey: 'pingCm',
    fallbackName: '移动',
    shortLabel: 'CM',
    defaultPlaceholder: 'gd-cm-dualstack.ip.zstaticcdn.com'
  }),
  Object.freeze({
    key: 'bd',
    targetField: 'custom_bd',
    nameField: 'custom_bd_name',
    pingField: 'ping_bd',
    lossField: 'loss_bd',
    labelKey: 'pingBd',
    fallbackName: 'BGP',
    shortLabel: 'BGP',
    defaultPlaceholder: 'ip.zstaticcdn.com'
  }),
  Object.freeze({
    key: 'node_1',
    targetField: 'node_1',
    nameField: 'node_1_name',
    pingField: 'ping_node_1',
    lossField: 'loss_node_1',
    labelKey: 'node1',
    fallbackName: 'Node 1',
    shortLabel: 'N1',
    defaultPlaceholder: 'host[:port] / [IPv6]:port'
  }),
  Object.freeze({
    key: 'node_2',
    targetField: 'node_2',
    nameField: 'node_2_name',
    pingField: 'ping_node_2',
    lossField: 'loss_node_2',
    labelKey: 'node2',
    fallbackName: 'Node 2',
    shortLabel: 'N2',
    defaultPlaceholder: 'host[:port] / [IPv6]:port'
  }),
  Object.freeze({
    key: 'node_3',
    targetField: 'node_3',
    nameField: 'node_3_name',
    pingField: 'ping_node_3',
    lossField: 'loss_node_3',
    labelKey: 'node3',
    fallbackName: 'Node 3',
    shortLabel: 'N3',
    defaultPlaceholder: 'host[:port] / [IPv6]:port'
  }),
  Object.freeze({
    key: 'node_4',
    targetField: 'node_4',
    nameField: 'node_4_name',
    pingField: 'ping_node_4',
    lossField: 'loss_node_4',
    labelKey: 'node4',
    fallbackName: 'Node 4',
    shortLabel: 'N4',
    defaultPlaceholder: 'host[:port] / [IPv6]:port'
  })
]);

export const LATENCY_NODE_KEYS = Object.freeze(LATENCY_NODE_DEFS.map(def => def.key));
export const LATENCY_NODE_DEF_MAP = Object.freeze(Object.fromEntries(LATENCY_NODE_DEFS.map(def => [def.key, def])));
export const DEFAULT_HOMEPAGE_LATENCY_NODES = Object.freeze(['ct', 'cu', 'cm']);
export const MAX_HOMEPAGE_LATENCY_OVERRIDES = 200;

const VALID_LATENCY_NODE_SET = new Set(LATENCY_NODE_KEYS);
const FORBIDDEN_OVERRIDE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function normalizeHomepageLatencyNodes(value, fallback = DEFAULT_HOMEPAGE_LATENCY_NODES) {
  if (value === undefined || value === null || value === '') {
    return [...fallback];
  }
  let list = value;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch (_) {
      return [...fallback];
    }
  }
  if (!Array.isArray(list)) {
    return [...fallback];
  }

  const normalized = [];
  const seen = new Set();
  for (const item of list) {
    const key = String(item ?? '').trim();
    if (!VALID_LATENCY_NODE_SET.has(key) || seen.has(key)) continue;
    seen.add(key);
    normalized.push(key);
  }
  return normalized;
}

export function normalizeHomepageLatencyOverrides(value) {
  if (!value) return {};
  let source = value;
  if (typeof source === 'string') {
    try {
      source = JSON.parse(source);
    } catch (_) {
      return {};
    }
  }
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return {};
  }

  const normalized = {};
  let count = 0;
  for (const [rawId, rawNodes] of Object.entries(source)) {
    if (count >= MAX_HOMEPAGE_LATENCY_OVERRIDES) break;
    const serverId = String(rawId ?? '').trim();
    if (!serverId || serverId.length > 128 || FORBIDDEN_OVERRIDE_KEYS.has(serverId)) continue;
    const nodes = normalizeHomepageLatencyNodes(rawNodes, []);
    if (nodes.length === 0) continue;
    normalized[serverId] = nodes;
    count += 1;
  }
  return normalized;
}

export function resolveHomepageLatencyNodes(server, sysConfig) {
  const serverId = String(server?.id ?? '').trim();
  const overrides = sysConfig?.homepage_latency_overrides;
  if (serverId && overrides && typeof overrides === 'object' && !Array.isArray(overrides) && Object.prototype.hasOwnProperty.call(overrides, serverId)) {
    const overrideNodes = normalizeHomepageLatencyNodes(overrides[serverId], []);
    if (overrideNodes.length > 0) {
      return { nodes: overrideNodes, isOverride: true };
    }
  }
  return {
    nodes: normalizeHomepageLatencyNodes(sysConfig?.homepage_latency_nodes),
    isOverride: false
  };
}
