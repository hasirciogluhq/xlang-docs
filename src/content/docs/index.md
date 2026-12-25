---
title: xlang documentation
---

xlang is a low-level systems language. Its compiler, `xlc`, is self-hosted: it is written in xlang and builds itself, and every backend stage (the code generators of each CPU, the object writers and the linker) is its own xlang code. Its standard library is written in xlang and lives in `std/`. There is no C runtime: the compiler knows only the language, the CPU primitives and a closed list of builtins, and everything that happens at run time is ordinary xlang code.

Source files use the `.xl` extension. This site is the only documentation source for the project; people and AI tools read the same pages.

## Sections

- **Language**: the language reference (types, statements, control flow, generics, tuple values, attributes, modules, conditional compilation, builtins), plus the smaller pages on classes, `defer`, the entry point and variadic functions.
- **Compiler**: installing the compiler, linking, packages, the runtime (panic, allocator and unwinding roles), testing, and known limitations.
- **Standard library**: one page per area (strings, collections, cryptography, mathematics, encodings, compression, archives, files and arguments, TLS, HTTP, processes, cloud storage, and so on) and the system call number tables.
- **Libraries**: packages outside the standard library.

## Where things live

- Language reference: [Language](/language/)
- Build and install: [Install](/compiler/install/)
- The `xl` command (`run`, `build`, `check`, `env`, `pkg`, `lc`, `self-update`): [The xl tool](/compiler/cli/)
- Dependencies from git repositories, `xlang.local.toml`: [Packages](/compiler/packages/)
- Running the test suites: [Testing](/compiler/testing/)
- Testing and releasing on GitHub: [CI and releases](/compiler/ci/)
- Examples: [Examples](/examples/)
- Standard library overview: [Standard library](/std/)
- Messages between programs, Protobuf: [Messages](/libraries/messages/)
- Open decisions and deferred work: [Known limitations](/known-limitations/)

## Source

The repository is at [github.com/hasirciogluhq/xlang](https://github.com/hasirciogluhq/xlang).
