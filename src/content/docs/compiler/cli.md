---
title: The xl tool
---

`xl` is the one command a user runs. It scaffolds a new project (`xl new`, `xl init`), installs the compiler (`xl lc`) and the standard library (`xl std`), manages packages (`xl pkg`), builds and runs programs through the compiler `xlc` (`xl check`, `xl build`, `xl run`), runs test files (`xl test`), repeats any of these when a source changes (`xl watch`), runs the project's own commands (`xl task`), installs programs from git (`xl install`), reports what a build would use (`xl env`) and updates itself (`xl self-update`). `xl` is written in xlang; its sources are `src/` of the xlang repository.

```
xl new <name> [main|lib] [--ci]      a new project in <name>/ (`xl new lib`: a library in lib/)
xl init [main|lib] [--ci]            a new project in the current directory
xl run [flags] [file.xl] [args...]   build and run a program; arguments after the file go to it
xl build [flags] [file.xl]           build an executable (or what --emit asks for)
xl check [flags] [file.xl]           type-check without writing anything
xl test [flags] [patterns...]        run the inline @test functions and the *.test.xl files
xl watch [run|build|check|test] ...  run the command again whenever a source changes
xl task [name] [args...]             run a command of the [scripts] table of xlang.toml, or list them
xl env [--json] [file.xl]            the compiler, stdlib and module roots a build of the file uses
xl fmt [flags] [paths...]            format the .xl files under the paths in place
xl pkg <command>                     packages: add, install, update, remove, list, tree, outdated, clean
xl install [flags] <repo[@ref]>...   build a program from git and install it for the user; --list shows them
xl uninstall <name>...               remove installed programs
xl lc <command>                      the compiler: install, update, list, use, remove, clean
xl std <command>                     the standard library: install, update, list, use, remove, clean
xl sysroot <command>                 Microsoft's libraries for Windows builds: install, list, remove
xl completion <shell>                the completion script of bash, zsh, fish or powershell
xl self-update [--check] [--force]   replace this xl with the newest release
xl version                           print the version
```

`xl <command> --help` describes a command. Installing `xl` and the toolchain: [Install](/compiler/install/). Packages, `xlang.local.toml` and `xl install`: [Packages](/compiler/packages/).

## Formatting: `fmt`

```bash
xl fmt                    # every .xl file under the current directory, in place
xl fmt src/ tool.xl       # the files of a directory, and one file
xl fmt --check            # exit 1 and name the files a format would change; writes nothing
xl fmt --diff             # print the changes a format would make; writes nothing
xl fmt --stdin            # format standard input to standard output
xl fmt --indent 2         # the indent width, 1..16
```

A format writes every statement at the depth of its block and collapses runs of inner whitespace to one space and blank lines to one:

- A line that goes on with a statement (inside a bracket, after or before an operator, a contract clause) moves with that statement, so aligned arguments stay aligned.
- `//` comments stay on their lines with their text verbatim. Comments behind code that share a column keep sharing one.
- A directive (`#if`) in the first column stays there.

Operator spacing is the author's and long lines are not reflowed; a format never adds, drops or reorders a token, so it is safe on code that does not compile yet, and formatting twice is formatting once.

The indent comes from the `[fmt]` table of the project's `xlang.toml`:

```toml
[fmt]
indent = 4
```

The table is forward compatible: unknown keys and tables are ignored, and a missing file or table means the defaults. `--indent` overrides the file.

Without paths the `.xl` files under the current directory are formatted, skipping `.xlang`, `build` and `node_modules` and every hidden directory. The exit status is 1 when `--check` finds a file that would change.

## Scaffolding: `new`, `init`

```bash
xl new hello          # an executable project in hello/: xlang.toml, src/main.xl, .gitignore
xl new mylib lib      # a library project in mylib/: xlang.toml, src/lib.xl, src/index.xl, .gitignore
xl init               # the same, in the current directory (its name is the directory's name)
xl init lib           # a library project in the current directory
xl new hello --ci     # with GitHub workflows that test and release it
xl init --ci          # in an existing project: adds only those workflows
```

- **The kind.** `main` (an executable, the default) writes `src/main.xl`; `lib` (a package others import) writes `src/lib.xl` and an `index.xl` that re-exports it. Both start with an inline `@test` function, so `xl test` works at once, and both write an `xlang.toml` with `[package] root = "src"` and the newest language `edition`, and a `.gitignore` that ignores `.xlang/`. Without a kind and with a terminal, `xl` asks `main or lib?`; without a terminal (a script, CI) the kind is `main`.
- **Nothing is overwritten.** A directory that already has an `xlang.toml`, or a `src/main.xl`, `src/lib.xl` or `src/index.xl`, is refused (`E0740`), and nothing is written. `new` also refuses an existing directory that is not empty; `init` works in place by definition.
- **`xl run` finds the program.** Without a file, `xl run`, `xl build` and `xl check` use `main.xl` of the project root, then `main.xl` of its `[package] root` — the scaffolded `src/main.xl` — then `main.xl` of the current directory.
- **`--ci`** also writes the GitHub Actions workflows and the release-please files of [CI and releases](/compiler/ci/). In a directory that already has an `xlang.toml`, `xl init --ci` writes only those files, for a program when the project has a `main.xl` and for a library otherwise. A file that is already there is refused (`E0740`) and nothing is written.
- **Next steps.** An executable runs with `xl run`. A library is pushed as a repository and added to a project with `xl pkg add <host/user/repo>` ([Packages](/compiler/packages/)).

## Building: `check`, `build`, `run`

```bash
xl check                          # main.xl of the project root (or of the current directory)
xl build app.xl -O2 -o app        # flags on both sides of the file
xl run -O2 tool.xl input.txt -v   # input.txt and -v go to the program
xl run -- --port 8080             # main.xl, with arguments that look like flags
```

- **The file.** The program root is the `.xl` file named on the command line. Without one, `main.xl` of the project root (the directory of the nearest `xlang.toml` above the current directory) is used, then `main.xl` of the current directory. A missing file is `E0711`.
- **Flags** are the compiler's own (`xlc --help`: `-O2`, `-o out`, `--emit=obj`, `-D NAME=VALUE`, `--target`, `--safety`, `--crt`, `--link-arg=...`, ...) and pass through unchanged, in order. `--std=<dir>` is xl's: it replaces the stdlib for this call (see [the build environment](#the-build-environment)). `check` and `build` take flags before and after the file, and pass any other argument to the compiler as a prebuilt object or library to link (`xl build app.xl vendor/libz.a`); see [Linking](/compiler/linking/).
- **Drivers.** With `--emit=driver` the stdlib is not imported into every module (no `--import std`), because its allocator and its output are user mode.
- **`run`** builds the program into a private temporary directory (`$TMPDIR`, `%TEMP%` on Windows), runs it with the remaining arguments and removes the directory afterwards. Everything after the file, or after `--`, belongs to the program, so `xl run app.xl --help` passes `--help` to `app`. The program's exit status becomes xl's; a failed compile returns the compiler's status.
- **No network.** Builds read `xlang.lock` and `.xlang/cache` only. A package that is not in the cache is `E0741` with the fix `run xl pkg install`.
- `XL_VERBOSE=1` prints the full `xlc` command line before running it.

Every build hands the compiler its environment, then the caller's flags:

```
xlc <file> <objects and libraries> -M std=<stdlib> --import std -DfeatureDefaultAllocator=true \
    --edition <edition> -M <repository>=<dir> --edition <repository>=<edition> ...  <[build] flags of xlang.local.toml>  <your flags>
```

An `--edition` is passed only where an `xlang.toml` names one ([Packages](/compiler/packages/#xlangtoml)).

## Repeating: `xl watch`

```bash
xl watch                         # xl run, started again whenever a source changes
xl watch run -O2 app.xl --port 8080
xl watch check                   # type-check after every change
xl watch build app.xl -o app
xl watch test net/ -q            # the tests again
```

`xl watch` takes the arguments of `run` (the default), `build`, `check` or `test`, runs the command, and runs it again after every change. Ctrl+C ends it.

- **`run`** builds the program and starts it. On a change the program is asked to end (`SIGTERM`; on Windows it is ended at once) and killed when it still runs two seconds later; then the new build is made and started. A program that ends by itself is reported, and the watch goes on.
- **A failed build** prints the compiler's diagnostics and the watch waits for the next change.
- **What is watched**: the `.xl` files, `xlang.toml`, `xlang.lock` and `xlang.local.toml` of the project (outside a project, of the directory of the file; for `test`, of the current directory), and those of the packages used in place: `path` dependencies and the `[modules]` of `xlang.local.toml`. Directories named `build` or `node_modules`, or starting with `.`, are left out.
- **What counts as a change** is new content, a new file or a missing one; saving a file without changing it does not. The files are looked at five times a second instead of through the system's notifications, so it also works on network drives and container mounts.
- The messages of `xl watch` go to stderr, so the program's stdout stays its own.

## Tasks: `xl task`

```toml
[scripts]
serve = "xl run src/main.xl --port 8080"
release = 'xl test && xl build -O2 -o "dist/app"'
```

```bash
xl task                    # the scripts and their command lines
xl task serve --verbose    # runs: xl run src/main.xl --port 8080 --verbose
```

A script is one command line of the system's shell (`/bin/sh` on Linux and macOS, `cmd.exe` on Windows). It runs in the project root, the directory of the nearest `xlang.toml`. Arguments after the name are quoted and added to its end, and its exit status becomes xl's. A name that is not in the table is `E0740` and suggests the closest one.

## Testing: `xl test`

```bash
xl test                              # the inline tests of the project, then every *.test.xl under the current directory
xl test net/ json                    # the files under net/, and the files whose path contains "json"
xl test 'crypto/**/*.test.xl' -x rsa # a glob, without the files that contain "rsa"
xl test -q -j 4 --fail-fast          # 4 at a time, output of failures only, stop at the first failure
xl test --list 'tls*'                # print the selection; a glob without / matches a name at any depth
xl test -O2 --safety=checked         # compiler flags apply to every file
```

A test file is a program named `*.test.xl` whose exit status says whether it passed; [`std/testing`](/compiler/testing/) gives it a suite and a report. `xl test` builds each selected file with the same environment as `xl build` (the project's stdlib, packages and `xlang.local.toml`), runs it, and prints one result line per file, in file order:

```
 PASS  a.test.xl (338 ms)
 FAIL  net/broken.test.xl (build failed)
 FAIL  net/fail.test.xl (exit 1)

Tests  2 failed, 3 passed (5 files, 8 at a time)
Time   812 ms
  x net/broken.test.xl
  x net/fail.test.xl
```

- **Patterns.** A file selects itself. A directory selects every test file under it. A glob (any pattern with `*` or `?`) is matched against the path from the current directory: `*` and `?` stay inside one path segment and `**` spans any number of segments; a glob without `/` matches a name at any depth (`'ok*'` selects `net/http/ok.test.xl`), a glob that matches a directory selects the test files under it, and a glob ending in `.xl` also selects files that are not named `*.test.xl`. Anything else selects the test files whose path contains it. Several patterns add up; a pattern that selects nothing is `E0711`. Without a pattern every test file under the current directory runs. Directories named `build` or `node_modules`, or starting with `.`, are not searched.
- **Output.** Each file builds and runs in its own temporary directory, with stdin the null device. The compiler's diagnostics and the program's output go to a log that is printed under the file's result line, so parallel runs never interleave. A failure line says why: `build failed`, `exit N`, `killed by signal N`.
- **Colors** are on when stdout is a terminal and `NO_COLOR` is not set; the test programs are then built with the compiler's `--color=always`, and otherwise with `-DxlTestNoColor`, which turns off the colors of `std/testing`.
- **Exit status** is 0 when every selected file built and passed, 1 otherwise (also when `--fail-fast` skipped files).

| Flag | Meaning |
|------|---------|
| `-x`, `--exclude <pattern>` | drop the files the pattern selects; repeatable, same forms as a pattern |
| `-j`, `--jobs <n>` | build and run `n` files at once (default: one per CPU); the compilers running side by side share the CPUs |
| `-q`, `--quiet` | print a file's output only when it fails |
| `--fail-fast` | after the first failure, end the files still building or running and start no more |
| `--list` | print the selected files, one per line, and run nothing |
| `--no-color` | plain output |
| `--std=<dir>` | replace the stdlib, as for `xl build` |
| `-- <args...>` | pass the arguments to every test program |

Every other flag goes to the compiler for each file (`-O2`, `-D NAME=VALUE`, `--safety=checked`, `--target`, ...). `-o`, `--output`, `--emit` and `--check` are `E0740`, because `xl test` chooses each file's executable itself. Values take the forms `-j 4`, `-j4`, `--jobs 4` and `--jobs=4`.

### Inline tests

A unit test can sit next to the code it tests, in the same file, as a `@test` function ([Inline tests](/compiler/testing/#inline-tests-test)). Without a pattern, `xl test` first runs the inline tests of the project: each program root, `index.xl` and then `main.xl` of the `[package] root` (else of the current directory), is built with `xlc --test` and run. The results stream in as each test ends:

```
inline src/index.xl
  ✓ addWorks (0 ms)
  ✗ addBroken (src/index.xl:5)
      assertion failed
  ✗ crashes (src/index.xl:6)
      killed by signal 11
  ✓ afterCrash (0 ms)

Tests  2 failed, 2 passed (4 inline tests, 0 files, 8 at a time)
```

- The test program writes one JSON object per line and `xl test` prints each one as it arrives (below).
- A test that panics fails with the panic message and the next test runs. A test that kills the program (a signal, an exit) fails with that reason, and the program is started again after it.
- A test both roots reach (a module `main.xl` imports from the library) is reported once.
- `--list` names the roots as `PATH (inline)`. A pattern runs only files, no inline tests. The test runner is part of the stdlib; with a stdlib that has none, `xl test` says that the inline tests are skipped.

The test program `xlc --test` builds takes the arguments `--format=json`, `--from=N` (skip the first N tests) and names (run only the tests whose name contains one, or with `--exact` is one); `xl test -- <args>` passes more. Its JSON lines:

```
{"event":"start","count":4}
{"event":"run","index":0,"name":"addWorks","site":"src/index.xl:4"}
{"event":"pass","index":0,"name":"addWorks","site":"src/index.xl:4","ns":464}
{"event":"fail","index":1,"name":"addBroken","site":"src/index.xl:5","ns":1773,"message":"assertion failed"}
{"event":"done","passed":2,"failed":2,"ns":31000}
```

## Shell completion

`xl completion <shell>` prints the script that completes commands, flags, the scripts and packages of the project, installed releases and programs, and `.xl` files:

| Shell | Set up once |
|-------|-------------|
| bash | `echo 'eval "$(xl completion bash)"' >> ~/.bashrc`, on macOS `~/.bash_profile` |
| zsh | `echo 'source <(xl completion zsh)' >> ~/.zshrc`, after the line that runs `compinit` |
| fish | `xl completion fish > ~/.config/fish/completions/xl.fish` |
| PowerShell | `Add-Content $PROFILE 'xl completion powershell \| Out-String \| Invoke-Expression'` |

The script asks the installed `xl` for the candidates on every Tab, so it needs no update when `xl` gets one. `xl` changes no startup file itself; take the line out again when you uninstall `xl`.

## Windows libraries: `sysroot`

```bash
xl sysroot install --accept-license                      # everything for x64
xl sysroot install --accept-license --arch x64,arm64 --parts sdk,wdk
xl sysroot list
xl sysroot remove
```

A Windows program needs none of Microsoft's libraries. A build with the C runtime (`--crt=static`, `--crt=dynamic`) or a driver that names libraries of the driver kit does ([Linking](/compiler/linking/#windows-the-c-runtime-and-drivers)). `xl sysroot install` downloads them from Microsoft on any host:

| Part | Content | Source |
|------|---------|--------|
| `crt` | the C runtime: `libcmt`, `msvcrt`, `vcruntime`, `oldnames` | the Visual Studio 2022 release channel, the newest compiler |
| `sdk` | the universal C runtime and the import libraries of user mode | the NuGet package `Microsoft.Windows.SDK.CPP.<arch>`, a fixed version |
| `wdk` | the libraries of kernel mode; not for x86 | the NuGet package `Microsoft.Windows.WDK.<arch>`, a fixed version |

- **License.** The libraries are Microsoft's and under Microsoft's licenses. `xl sysroot help` prints the links; `--accept-license` says that you accept them, and nothing is downloaded without it.
- **`--arch`** is a list of `x64`, `arm64` and `x86` (default `x64`), **`--parts`** a list of the parts above (default all).
- **Checks.** The packages are compared with SHA-256 values that are part of `xl`; those of the C runtime with the values in Visual Studio's package list, which is itself trusted because of its HTTPS address. A mismatch is `E0792`. A failed install leaves the installed libraries as they were.
- **Place.** `$XLANG_HOME/sysroot/windows`, in the layout of `xwin splat`. `$XLANG_MIRROR` replaces the downloads with the files of `<mirror>/sysroot/`.
- **Use.** `xl check`, `build` and `run` add `--sysroot` when the target is Windows and the build has `--crt=static`, `--crt=dynamic` or `--emit=driver`, unless the command line names a `--sysroot`. On Windows, `LIB` of a developer prompt wins.

## The build environment

The compiler, the stdlib, the package roots and the extra flags of a file come from five layers. Each replaces what it names, lowest first:

| Layer | Sets | Source |
|-------|------|--------|
| 1. The active toolchain | compiler, stdlib | `$XLANG_HOME/toolchain.toml` (`xlc = "<tag>"`, `std = "<tag>"`), written by `xl lc` and `xl std` |
| 2. `xlang.toml` | package roots, language editions | each `xlang.lock` entry maps to `.xlang/cache/<repository>@<tag>`, each `path` dependency to its directory, and the project's own `[package] name`, when it is a repository path, to the project; `[package] edition` of the project and of each package |
| 3. `xlang.local.toml` | compiler, stdlib, package roots, flags | `[toolchain] xlc/std`, `[modules]`, `[build] flags` ([Packages](/compiler/packages/#xlanglocaltoml)) |
| 4. Environment | compiler, stdlib | `$XLC` (a compiler binary), `$XLANG_STD` (a stdlib directory) |
| 5. Command line | stdlib | `--std=<dir>` |

`$XLANG_HOME` defaults to `~/.xlang` (`%USERPROFILE%\.xlang` on Windows). Without a compiler the build stops with `E0790`; a stdlib directory without `index.xl` is `E0790` as well.

## `xl env`

```bash
xl env [--json] [--std=<dir>] [file.xl]
```

Prints the environment a build of the file would use, without building. A project that is not ready (no toolchain, a package missing from the cache) is reported in the output, not as a failure, because editors ask for every file they open; the exit status is 0 unless the arguments are wrong.

The text form has one `name value` line per item (`file`, `project`, `edition` when the project names one, `xlc`, `std`, one `module` per root, one `flag` per local flag, one `missing` per absent package, and `problem`). `--json` prints one compact JSON object, which the VS Code extension reads:

| Key | Type | Meaning |
|-----|------|---------|
| `file` | string | the absolute path of the program root |
| `project` | string | the directory of `xlang.toml`; empty outside a project |
| `edition` | string | `[package] edition` of the project; empty when it names none |
| `xlc` | string | the compiler binary |
| `xlcTag` | string | its toolchain tag; empty when layer 3–5 chose the compiler |
| `std` | string | the stdlib directory |
| `stdTag` | string | its toolchain tag; empty when layer 3–5 chose the stdlib |
| `modules` | `[{name, dir, edition}]` | the package roots, `std` not included, each with its own edition or an empty string |
| `flags` | `[string]` | `[build] flags` of `xlang.local.toml` |
| `arguments` | `[string]` | every compiler argument but the file and the caller's flags |
| `missing` | `[string]` | packages the project needs that are not in the cache |
| `problem` | string or null | why a build cannot start, as `error[CODE]: message (fix: ...)` |

```json
{"file":"/p/main.xl","project":"/p","edition":"2027-q1-merve","xlc":"/home/u/.xlang/xlc/v1.0.0/xlc","xlcTag":"v1.0.0","std":"/home/u/.xlang/std/v1.2.2","stdTag":"v1.2.2","modules":[{"name":"github.com/u/a","dir":"/p/.xlang/cache/github.com/u/a@v1.0.0","edition":""}],"flags":[],"arguments":["-M","std=/home/u/.xlang/std/v1.2.2","--import","std","-DfeatureDefaultAllocator=true","--edition","2027-q1-merve","-M","github.com/u/a=/p/.xlang/cache/github.com/u/a@v1.0.0"],"missing":[],"problem":null}
```

## Errors and exit status

xl's own errors print as `error[CODE]: message` and a `fix:` line, and exit with 1; a wrong command line (`xl` alone, an unknown command) exits with 2. The compiler's diagnostics are printed by the compiler itself, and its status is passed on.

| Code | Meaning |
|------|---------|
| `E0711` | the program root does not exist, or there is no `main.xl` to default to |
| `E0740` | a bad argument, or an invalid `xlang.toml`, `xlang.lock` or `xlang.local.toml` line |
| `E0741` – `E0744` | package errors, see [Packages](/compiler/packages/#diagnostics) |
| `E0790` | no compiler or stdlib installed, or the named one does not exist; also a compiler that cannot be started |
| `E0791` | a release could not be found or downloaded (network, unknown tag, `$XLANG_MIRROR` without it) |
| `E0792` | a downloaded asset is not listed in, or does not match, the release's `checksums.txt`, or is not an archive |
| `E0793` | an install or update could not be completed: a program of `xl install` that does not build, a broken release, a binary that does not start or reports another version, a directory that is not writable, an xl managed by Homebrew |
