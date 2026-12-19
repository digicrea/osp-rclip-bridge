import { activate } from '../index.js';

let settingsContribution = null;
let registeredCommand = null;
const values = new Map([
  ['rclipProgramToken', 'rclip-token'],
  ['runnerProgramToken', 'runner-token'],
  ['rclipProgramPath', '/opt/rclip/rclip'],
  ['runnerProgramPath', '/opt/osp-rclip-runner']
]);
const grants = [
  { token: 'rclip-token', path: '/opt/rclip/rclip', name: 'rclip' },
  { token: 'runner-token', path: '/opt/osp-rclip-runner', name: 'osp-rclip-runner' }
];
let hookCursor = 0;
const hooks = [];
const react = {
  createElement(type, props, ...children) { return { type, props: props || {}, children }; },
  useState(initial) {
    const index = hookCursor++;
    if (!(index in hooks)) hooks[index] = initial;
    return [hooks[index], (next) => { hooks[index] = typeof next === 'function' ? next(hooks[index]) : next; }];
  },
  useEffect(effect) { hookCursor++; effect(); }
};
const api = {
  react,
  settings: {
    get(key, fallback) { return values.has(key) ? values.get(key) : fallback; },
    set(key, value) { values.set(key, value); }
  },
  programs: {
    async list() { return grants; },
    async pick({ title, replacing }) {
      const isRunner = title.includes('Runner');
      const selected = isRunner
        ? { token: 'runner-token-new', path: '/home/test/.local/bin/osp-rclip-runner', name: 'osp-rclip-runner' }
        : { token: 'rclip-token-new', path: '/opt/rclip-new/rclip', name: 'rclip' };
      if (replacing) grants.splice(grants.findIndex((grant) => grant.token === replacing), 1);
      grants.push(selected);
      return selected;
    }
  },
  registerSettings(contribution) { settingsContribution = contribution; },
  registerSlot() { throw new Error('Bridge must not add a visible Library setup strip.'); },
  commands: { register(command) { registeredCommand = command; } }
};

activate(api);
if (!settingsContribution) throw new Error('Bridge settings were not registered.');
if (settingsContribution.title !== 'RClip Bridge' || typeof settingsContribution.component !== 'function') {
  throw new Error('Bridge settings contribution is malformed.');
}
if (!registeredCommand || registeredCommand.name !== 'rclip-bridge-search') {
  throw new Error('Bridge search command was not registered.');
}

hookCursor = 0;
const root = settingsContribution.component();
const tree = root.type(root.props);
const buttons = [];
function walk(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'button') buttons.push(node);
  for (const child of node.children || []) walk(child);
}
walk(tree);
if (buttons.length !== 2) throw new Error(`Expected two configuration buttons, found ${buttons.length}.`);
if (buttons.some((button) => /Test RClip search|diagnostic/i.test(String(button.children?.[0])))) {
  throw new Error('Diagnostic search UI must not be part of Bridge settings.');
}
await buttons[0].props.onClick();
if (values.get('rclipProgramToken') !== 'rclip-token-new') throw new Error('RClip grant was not updated.');
await buttons[1].props.onClick();
if (values.get('runnerProgramToken') !== 'runner-token-new') throw new Error('Runner grant was not updated.');

console.log('PASS: Bridge exposes only executable configuration in Extension Preferences; no Library setup/test strip is registered.');
