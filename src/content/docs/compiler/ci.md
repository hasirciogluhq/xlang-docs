---
title: CI and releases
---

Two reusable GitHub workflows test and release an xlang project. A project calls them with a few lines; `xl new --ci` writes those for a new project, `xl init --ci` for an existing one.

| Workflow | Does |
| --- | --- |
| `xl-ci.yml` | `xl test` on Linux (x86-64, arm64) and Windows, with the newest released `xl`, `xlc` and stdlib |
| `xl-release.yml` | keeps a release pull request open with [release-please](https://github.com/googleapis/release-please); for a program, builds and uploads the archives of every target |

## Setting up

```bash
xl new hello --ci        # a new program
xl new mylib lib --ci    # a new library
xl init --ci             # an existing project: adds the files below and changes nothing else
```

| File | Content |
| --- | --- |
| `.github/workflows/ci.yml` | calls `xl-ci.yml` on every push to `main` and every pull request |
| `.github/workflows/release.yml` | calls `xl-release.yml` on every push to `main` |
| `release-please-config.json` | the settings of release-please |
| `.release-please-manifest.json` | the version released last; for a project that already has releases, write its newest version here |

Then turn on *Allow GitHub Actions to create and approve pull requests* in the repository's Settings, Actions, General. Without it release-please cannot open its pull request.

## Making a release

1. Commits on `main` are [Conventional Commits](https://www.conventionalcommits.org/): `fix: ...` raises the patch version, `feat: ...` the minor version. The first `feat:` makes 0.1.0.
2. release-please opens a pull request with the next version and the changelog, and updates it with every push.
3. Merging that pull request makes the tag and the GitHub release.

A **library** is then released: `xl pkg install` takes it from the tag.

A **program** is tested on the tag and built for every target. Its release is a draft until every archive is uploaded, so nobody meets a release without files:

```
hello_1.2.0_linux_amd64.tar.gz
hello_1.2.0_linux_arm64.tar.gz
hello_1.2.0_windows_amd64.zip
checksums.txt                     SHA-256 of each archive
```

When a run fails after the merge, *Re-run failed jobs* continues it. To build an existing tag again, start the workflow by hand with its `tag`.

Pull requests that release-please opens start no other workflow, because GitHub does not run workflows for what a workflow's own token did. The tests of a program therefore run again on the tag, before anything is built.

## `xl-release.yml`

```yaml
permissions:
  contents: write
  pull-requests: write
  issues: write

jobs:
  release:
    uses: hasirciogluhq/xlang/.github/workflows/xl-release.yml@ci-v0
    with:
      entry: src/main.xl
      targets: linux-amd64 windows-amd64 darwin-arm64
      flags: |
        -O2
        -DappVersion="{version}"
```

| Input | Default | Meaning |
| --- | --- | --- |
| `entry` | | The program root; empty for a library |
| `name` | the repository's name | The name of the executable and of the archives |
| `targets` | `linux-amd64 linux-arm64 windows-amd64` | Also `windows-arm64`, `darwin-amd64` and `darwin-arm64` |
| `flags` | `-O2` | Flags of `xl build`, one argument per line; `{version}` is the version without its `v` |
| `files` | `README.md` and `LICENSE`, those that exist | Files to put next to the executable, one per line |
| `test` | `xl test` | What must pass on the tag before the build |
| `runners` | as in `xl-ci.yml` | The runners of that test |
| `working-directory` | `.` | The directory of the project |
| `branch` | the branch of the run | The branch releases are made from |
| `tag` | | Build and upload this existing release tag; release-please does not run |
| `dry-run` | `false` | Test, build and package without a release; the archives are the artifact `xl-release` |
| `xl-version`, `xlc-version`, `std-version` | the newest | Release tags to use instead |

The output `tag` is the tag the run released, or empty.

- **The version in the program.** `-DappVersion="{version}"` makes the constant `appVersion`; `#ifdef appVersion` tells a release from another build.
- **One runner builds every target**, because `xlc` writes and links the executables of every OS and CPU on any host. A target that no runner of `runners` matches is built but not tested.
- **What is cached.** The toolchain and the packages of `xlang.lock` are. The builds use no object cache: a whole build takes seconds, and one from cached objects keeps the functions a program never calls.
- **Drafts.** The release stays a draft because `release-please-config.json` sets `"draft": true`, and has its tag at once because it sets `"force-tag-creation": true`. A program needs both.

## `xl-ci.yml`

```yaml
jobs:
  test:
    uses: hasirciogluhq/xlang/.github/workflows/xl-ci.yml@ci-v0
    with:
      runners: '["ubuntu-24.04", "windows-2025", "macos-15"]'
      run: |
        xl test
        xl fmt --check
```

| Input | Default | Meaning |
| --- | --- | --- |
| `run` | `xl test` | The commands, run in Bash with `xl` and `xlc` on `PATH` and `XLC` and `XLANG_STD` set |
| `runners` | `["ubuntu-24.04", "ubuntu-24.04-arm", "windows-2025"]` | The runners, as a JSON array |
| `working-directory` | `.` | The directory of the project |
| `ref` | the commit of the run | What to test instead |
| `xl-version`, `xlc-version`, `std-version` | the newest | Release tags to use instead |

## Versions

`@ci-v0` follows the newest tested version of both workflows. A commit SHA in its place pins one.
