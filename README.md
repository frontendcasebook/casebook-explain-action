# Frontend Casebook Explain

A GitHub Action that explains frontend reports in plain English in the job summary, each finding with a link to [The Frontend Casebook](https://frontendcasebook.com/) case that shows the bug and its fix. It reads Lighthouse reports, axe results, HAR exports, saved response headers, bundle stats from webpack, Rollup, Vite or esbuild, Chrome traces and logs.

It runs [`explain`](https://www.npmjs.com/package/@frontendcasebook/explain) from `@frontendcasebook/explain` on the files you name. It only reports unless you set `fail-on`, `forbid` or `budget-eager`.

## Usage

After Lighthouse CI:

```yaml
name: Lighthouse
on: pull_request
permissions:
  contents: read
jobs:
  lighthouse:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: '24'
      - run: npm ci && npm run build
      - run: npx @lhci/cli collect --static-dist-dir=dist
      - uses: frontendcasebook/casebook-explain-action@v1
        with:
          files: .lighthouseci/lhr-*.json
```

On bundle stats, failing the build when a chunk passes 150 KB or a mock library ships. Write the stats first: `webpack --json > stats.json`, rollup-plugin-visualizer with `template: 'raw-data'`, or esbuild's `metafile`.

```yaml
      - run: npx webpack --json > dist/stats.json
      - uses: frontendcasebook/casebook-explain-action@v1
        with:
          files: dist/stats.json
          budget: '150'
          forbid: msw,**/__mocks__/**
          fail-on: big-chunk
```

## Inputs

| Input | Default | What it does |
| --- | --- | --- |
| `files` | required | Report files or globs, separated by spaces, commas or new lines. `**` matches any depth. A path with spaces is not supported. |
| `budget` | `200` | Chunk size limit for bundle stats, in KB. |
| `forbid` | none | Fail when these reach the bundle, comma-separated: package names (`msw`, `@axe-core/*`) or path globs (`**/__mocks__/**`). The summary names the import chain. |
| `budget-eager` | none | Fail when the first-load JavaScript is over this many KB. |
| `fail-on` | none | Fail the step when a finding matches: `any`, or ids such as `big-chunk` or `har:chunk-404`, comma-separated. |
| `version` | `0.1` | The version of `@frontendcasebook/explain` to run. |

The step also fails when no file matches `files`, or when a named file can't be read; the other files are still explained.

## Outputs

| Output | What it holds |
| --- | --- |
| `findings` | The number of findings across all reports. |
| `failing` | The number of findings that fail the build. |

## What it reads and sends

The action installs `@frontendcasebook/explain` from the npm registry into the runner's temporary folder and reads only the files you name. Nothing is sent to The Frontend Casebook or anywhere else. The summary links to public case pages. Text from the reports is escaped, so it can't add HTML to the summary.

It needs Node 20.19 or later on the runner; `actions/setup-node` as above is the simplest way.

## Licence and security

MIT, see [LICENSE](LICENSE). The reports explain reads and the cases it links are described on [frontendcasebook.com/open-source/](https://frontendcasebook.com/open-source/). Report a vulnerability privately: see [SECURITY.md](SECURITY.md).
