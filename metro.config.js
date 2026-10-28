/**
 * Metro module/watch configuration for this repository. Generated databases, exports and archived dependencies under .local must not be crawled as application modules.
 */
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// Runtime databases, old dependency snapshots and exports are not app modules.
const generated = path.join(__dirname, '.local')
  .split(/[\\/]/)
  .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('[/\\\\]');
const previous = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(previous) ? previous : previous ? [previous] : []),
  new RegExp(`^${generated}(?:[/\\\\]|$)`),
];

module.exports = config;
