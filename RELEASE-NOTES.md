# OSP RClip Bridge 1.0.0

First clean release of the local Safelight-to-RClip bridge.

- Native executable selection and approval are managed in Preferences → Extensions.
- No diagnostic Library strip is registered.
- Uses a separately compiled POSIX C Runner; Safelight approval is required for both Runner and RClip.
- Validates result counts from 1 to 99 and returns the RClip JSON results.
- Companion extension: OSP RClip Search.

Requires Safelight 3.2.12 or later. Native Runner source is included; build with `make`.
