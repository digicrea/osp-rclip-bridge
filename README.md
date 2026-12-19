# OSP RClip Bridge

A small local native-program bridge that connects Safelight to the RClip semantic photo-search CLI. It is designed to be used with [OSP RClip Search](https://github.com/digicrea/osp-rclip-search), while exposing its search operation through Safelight's extension-command API.

## What it does

- Reads the active local Safelight project path through Safelight's public extension API.
- Keeps explicit Safelight program permissions for the user's RClip executable and OSP RClip Runner.
- Starts the Runner with the active project, query and requested result count.
- Returns RClip's JSON results to calling extensions without changing photographs, metadata or the Safelight catalogue.
- Keeps the native-program configuration in **Preferences → Extensions → OSP RClip Bridge**.

The Bridge itself does not provide a separate search interface. Install [OSP RClip Search](https://github.com/digicrea/osp-rclip-search) for the Library search bar.

## Requirements

- Safelight 3.2.12 or later.
- RClip 5.x installed locally.
- Linux x86_64 / POSIX for the supplied C Runner source.
- `cc`, `make` and Node.js 20+ if building and running the tests locally.

## Install the Safelight extension

The Safelight release asset is `osp-rclip-bridge-1.0.0.zip`. Safelight installs this extension ZIP through its Extensions window. For local development, copy `safelight.json` and `index.js` into a Developer Tools folder such as `~/safelight-dev/rclip-bridge/`, then open **Preferences → Developer Tools → Rescan**.

## Build the native Runner

The Runner is a separate native executable. It is not automatically installed by Safelight, and Safelight asks for its own explicit permission before running it.

From the repository directory:

```bash
make
./build/osp-rclip-runner --version
```

Expected output:

```text
osp-rclip-runner 1.0.0
```

Install it in a stable per-user location:

```bash
mkdir -p ~/.local/bin
install -m 755 build/osp-rclip-runner ~/.local/bin/osp-rclip-runner
```

Then open **Preferences → Extensions → OSP RClip Bridge**:

1. Select the local RClip executable, for example `/data/Applications/Rclip-5/rclip`.
2. Select `~/.local/bin/osp-rclip-runner`.
3. Approve both executable paths in Safelight's consent dialogues.

The Runner changes to the active project directory and then replaces itself with RClip using `execv()`. It does not invoke a shell. It forwards the query and `--top N` (1–99) to RClip and returns the JSON output unchanged.

## Security and scope

Safelight runs approved native programs with the user's account permissions. Approve only the RClip executable you installed and a Runner built from this source. The Bridge does not upload photographs or search results to a remote service. RClip maintains its own local index in its normal data directory.

The Bridge is purpose-built for RClip in this release. Its command boundary may be reusable by future extensions, but this release is not a general-purpose arbitrary-command runner.

## Tests

```bash
npm test
```

The mock tests exercise command registration, settings, permission-token lookup, query/result-count forwarding and Runner arguments. The Runner smoke test uses a harmless local executable stub. These automated tests complement, but do not replace, the live Safelight desktop tests documented in `TEST-NOTES.md`.

## Compatibility

- Extension: Safelight 3.2.12 or later.
- Native Runner: Linux/POSIX source build; Windows and macOS binaries are not included.
- Windows and macOS: Native binaries are not included. Support for these platforms has not yet been tested or verified !

## License

MIT. See [LICENSE](LICENSE).
