import { activate } from '../index.js';

let registeredCommand = null;
let nativeCall = null;
const settings = new Map([
  ['rclipProgramToken', 'rclip-token'],
  ['runnerProgramToken', 'runner-token']
]);
const api = {
  settings: {
    get(key, fallback) { return settings.has(key) ? settings.get(key) : fallback; },
    set(key, value) { settings.set(key, value); }
  },
  programs: {
    async list() {
      return [
        { token: 'rclip-token', path: '/opt/rclip/rclip', name: 'rclip' },
        { token: 'runner-token', path: '/opt/osp-rclip-runner', name: 'osp-rclip-runner' }
      ];
    },
    async run(token, args, options) {
      nativeCall = { token, args, options };
      return {
        exitCode: 0,
        killed: null,
        stdout: JSON.stringify([{ score: 0.321, filepath: '/project/owl.jpg' }]),
        stderr: '',
        files: {}
      };
    }
  },
  stores: {
    useProjectStore: { getState: () => ({ opening: false, root: { id: 'root' }, name: 'Test Project' }) },
    useCatalogStore: { getState: () => ({ loading: false, photos: [{ id: '1' }] }) }
  },
  project: { pathOf: () => '/project' },
  registerSlot() {},
  registerSettings() {},
  commands: {
    register(command) { registeredCommand = command; }
  }
};

activate(api);
if (!registeredCommand) throw new Error('Bridge command was not registered');
let commandResult;
await registeredCommand.run({
  words: ['owl in tree stump', '--top', '99'],
  photos: [],
  signal: undefined,
  info() {}, print() {}, warn() {}, progress() { return { update() {}, done() {} }; },
  result(value) { commandResult = value; }
});
if (!nativeCall) throw new Error('Bridge did not run the native Runner');
if (nativeCall.token !== 'runner-token') throw new Error('Bridge used the wrong Runner grant');
const topIndex = nativeCall.args.indexOf('--top');
if (topIndex < 0 || nativeCall.args[topIndex + 1] !== '99') throw new Error('Bridge did not pass --top 99 to the Runner');
if (nativeCall.args[nativeCall.args.indexOf('--query') + 1] !== 'owl in tree stump') throw new Error('Bridge did not preserve the complete search phrase');
if (commandResult?.requestedResults !== 99 || commandResult?.matches?.length !== 1) throw new Error('Bridge result metadata is incorrect');

for (const invalid of ['0', '100', 'x']) {
  let rejected = false;
  try {
    await registeredCommand.run({
      words: ['test query', '--top', invalid], photos: [], signal: undefined,
      info() {}, print() {}, warn() {}, progress() { return { update() {}, done() {} }; },
      result() {}
    });
  } catch (error) {
    rejected = /between 1 and 99/.test(String(error));
  }
  if (!rejected) throw new Error(`Bridge did not reject invalid result count ${invalid}`);
}

console.log('PASS: Bridge validates the 1–99 range and forwards the query and --top 99 to the native Runner.');
