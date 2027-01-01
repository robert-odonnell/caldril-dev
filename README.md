# Caldril.dev

[Caldril.dev](https://caldril.dev) is the TypeScript playground, developer guide and execution explorer for [Caldril](https://github.com/robert-odonnell/caldril-system).

The compiler and VM run in a module worker. Editing a program never submits it to a server. The worker fetches the WebAssembly toolchain on the first compile, uses a fresh VM run for each execution and reuses a compiled module while the source and Caldril compiler level stay the same. Stop terminates the worker. Shared URLs carry source and settings in the fragment. Only share code you intend to disclose.

## Check the wording

Use [ISO 24495-1:2023](https://www.iso.org/standard/78907.html) as a plain-language guide. Start with what the reader wants to do. Say where to run each command, what to expect and how to fix a common mistake. Use the same names as the controls and keep exact API names searchable.

Ask someone new to Caldril to print a message, fix a missing score and choose between the SDK and the command-line tools. Ask a host developer to resume a paused program and explain what happens if a reply arrives twice. Watch where they hesitate, revise those instructions and try again.

## Update the SDK guides

Set the public system revision, NuGet package version and embedding revision together in `scripts/runtime.mjs`. Copy the embedding repository’s `examples/dotnet` and `examples/durable` projects into `samples/catalog` and `samples/approval` respectively, keeping the license and instructions. The build checks the project versions, renders the guest programs from those files and creates both downloads. Test each extracted project against NuGet before deploying.

The playground uses the WebAssembly browser host. The durable example runs in a separate .NET host. Its decision buttons show which command to run and the output to expect.

When adding a public page, include it in the `/sitemap.xml` page list in `scripts/build.mjs`.

## Run locally

Use Node 24 and npm. First provide the browser compiler and VM in one of these ways.

- In a full system checkout, build the browser bundle in the system root with `npm run build`. The site looks for `../../bin/wasm`.
- On Linux, install .NET 10, CMake, Ninja, Python and Git, then run `bash scripts/engine.sh` here. The script fetches the public revision in `scripts/runtime.mjs`, installs the `wasm-tools` workload and puts the build in `.cache/wasm`.
- Set `CALDRIL_WASM` to the directory of a matching Release build.

```sh
npm ci --ignore-scripts
npm run build
npm test
npm run dev
```

Open [the local playground](http://127.0.0.1:4174). Rebuild after source changes. To test with a local [Caldril.com](https://github.com/robert-odonnell/caldril-com) checkout, set `CALDRIL_COM_ORIGIN=http://127.0.0.1:4173` and `CALDRIL_DEV_ORIGIN=http://127.0.0.1:4174` before building both sites.

## What ships

- `/` and `/tutorials` provide a CodeMirror editor, compiler diagnostics, RMOD downloads, instruction counts and four exercises. The input limit is 32,768 characters. A run can grant only console output, with a budget from zero to one million instruction units. A watchdog ends a long-running worker. `src/outcome.js` compares the output with the example or exercise target. A guided exercise is complete when both the output and the answer are correct.
- [Choose a Caldril compiler level](https://caldril.dev/guide#levels) explains how Caldril checks TypeScript and links to three versions of the scores example. [With a fallback](https://caldril.dev/?example=5) compiles at levels 4, 3 and 2. [Direct read](https://caldril.dev/?example=6) compiles at 3 and 2. [Using var](https://caldril.dev/?example=7) needs level 2. The playground and command-line compiler offer Caldril levels 2, 3 and 4. Caldril level 1 belongs to the separate JavaScript interpreter.
- The guide and the playground share `src/levels.html`. Update the [examples of common errors](https://caldril.dev/guide#rules) in `src/guide.html` and the [instructions for coding agents](https://caldril.dev/guide#agents) in `src/agent-rules.js` when the compiler rules change. Check the examples at all three levels before publishing.
- `/hosting` lists built-in and host-defined capabilities, builds a local `caldril-run` command and covers providers, services and natives. Edit `src/grants.js` to update the list and command. The build uses the source in `hosting-examples/` for both the guide and its downloadable ZIP. Check the examples with the commands in `hosting-examples/README.md`.
- `/knowledge` includes two exercises and a downloadable local MCP project. To verify it separately, enter `knowledge-mcp` with the CLI tools on PATH, run `npm ci` and then `npm test`. Use trusted queries only.
- `/explorer` replays the supplied recording of `maptrace.ts`. It is independent of live runs.
- `/embed` is the compact playground embedded by Caldril.com. The build sets an explicit parent origin and excludes the embed from search.

## Deployment

GitHub Actions caches the engine by public system revision. On a push to main it builds the pages, verifies the generated output and deploys `dist` to Azure Static Web Apps using the repository secret `AZURE_STATIC_WEB_APPS_API_TOKEN`. Pull requests run the checks without deploying. For preview hosts, set both origin variables in GitHub. Remove those variables for the canonical domains.

To upgrade the engine, set `commit` in `scripts/runtime.mjs` to the desired public system commit and rebuild the cached bundle locally. The browser loader decodes versioned gzip files and verifies the .NET resource digests. The deployment contains the compiler’s third-party notices and license files for the UI dependencies.

The site source is [MIT licensed](LICENSE).
