# OSP RClip Bridge 1.0.0 — test notes

## Automated checks

- JavaScript syntax checked.
- Bridge mock test: command registration, permission-token lookup, active-project path, query preservation, result-limit validation and `--top` forwarding.
- Settings mock test: Preferences settings are registered; no diagnostic Library slot is contributed.
- Native Runner compiled with strict compiler warnings and smoke-tested with a harmless executable stub.
- Runner rejects result limits outside 1–99 and forwards the query and project working directory.

## Live desktop verification

Marc tested the integration on Kubuntu Linux with Safelight 3.2.12 and RClip 5.0.1. The Bridge successfully launched RClip in the active local Safelight project and returned structured JSON results. Search was also tested through the companion OSP RClip Search extension, including result counts of 1 and 99, result ordering, opening a result in Develop and clearing search to restore the complete Library.

## Platform caveat

The live test is on Linux. The C Runner uses POSIX APIs and is not a Windows or macOS build.
