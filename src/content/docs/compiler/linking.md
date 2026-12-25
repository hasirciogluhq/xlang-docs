---
title: xlang Linking Reference
---

This document describes how the compiler turns a program into an executable, shared library or static archive today. xlang uses no libc and no C runtime: the compiler links only its own output.

---

## Pipeline

```text
.xl sources -> parse/check -> HIR -> MIR (optimizer) -> code generator -> object (.o / .obj) -> linker -> executable / shared library
                                                                                     \-> archiver -> static library
```

Every stage is part of `xlc` and written in xlang: the code generator of each CPU, the object writers (ELF, Mach-O, COFF), the archiver and the linker. No external compiler, assembler or linker runs. `xlc file.xl` runs the whole pipeline (`xl build file.xl` runs it with the project's stdlib and packages, see [The xl tool](/compiler/cli/)). `--emit` selects where it stops or what it produces: `exe` (default), `obj`, `header`, `static` (archive), `shared`. `-o -` writes `obj` and `header` to stdout. `xl run file.xl` builds into a temporary executable and runs it.

---

## What gets linked

- The program's object code, including the modules of every module root it imports: the stdlib (`-M std=<dir> --import std`) and the packages (`-M <repository>=<dir>`).
- Prebuilt object files and archives named on the command line after the program root: `xlc main.xl vendor/fast.o vendor/libz.a`, or `xl build main.xl vendor/fast.o vendor/libz.a` (executables and shared libraries only).
- For an executable, the compiler-generated entry stub (see below).
- Nothing else: there is no C runtime, no implicit `-lc`, no `-pthread`. Memory routines such as `memcpy` are stdlib code exported with C names.
- `--incremental` writes one object per module into a cache directory (`--cache-dir`, default `.xlc-cache` next to the output) and reuses unchanged ones. An object is named by a hash of the build configuration, the compiler build (a hash of the `xlc` executable), the module's source and the hashes of the modules it imports, so a changed module, a module it depends on, other flags or another compiler build give a new object. A module's object holds every function and global of that module; the root module's object also holds the generic instances and drop glue any module asks for, so it is written again whenever any module changes.

An object or static library built by xlang contains the stdlib modules it imported, so one meant to be linked into another xlang program is built without the stdlib (plain `xlc lib.xl --emit=obj`, no `-M std`), or the link fails with duplicate symbols.

---

## The linker

The compiler links with its own linker; nothing has to be on `PATH`:

| Target OS | Output | Notes |
|-----------|--------|-------|
| Linux | ELF | static program with entry `_start`; a dynamic program with `--crt=dynamic`; `.so` shared libraries |
| macOS | Mach-O | entry `_start`, dyld load commands, chained fixups and the ad-hoc code signature arm64 needs; `.dylib` shared libraries |
| Windows | PE | entry `mainCRTStartup`, console subsystem, import tables written directly (no import libraries); `.dll` shared libraries; `.sys` drivers |

The same linker serves every target, so cross-compilation needs only `--target <triple>`. arm64 code runs on every ARMv8.0 CPU (a Raspberry Pi 3 or 4 included); Apple targets, and a `--cpu` that has them (`armv8.1-a`, `neoverse-n1`), use the atomic instructions of ARMv8.1. `--link-arg` passes `-LDIR`, `-lNAME`, `-Wl,-rpath,DIR`, `/libpath:DIR` and input files to it.

---

## Windows: the C runtime and drivers

A Windows program needs none of Microsoft's libraries. Two kinds of build use them, on any host:

- `--crt=static` or `--crt=dynamic` links Microsoft's C runtime (what `cl /MT` and `/MD` choose), for a program with C or C++ objects that need it. `--crt=none` is the default.
- A driver may name libraries of the Windows Driver Kit (`--link-arg -lfltmgr`).

`--sysroot DIR` says where they are: an `xwin splat` directory, or a copy of Visual Studio's `VC` and of `Windows Kits`. `xl sysroot install` downloads them and `xl build` then passes the option itself ([The xl tool](/compiler/cli/#windows-libraries-sysroot)). Without `--sysroot` the compiler reads the `LIB` variable, which a Visual Studio developer prompt sets.

`--subsystem console|windows|native` sets the subsystem of a program (default `console`).

### Drivers

`--emit=driver` builds a kernel-mode driver (`.sys`) for `x86_64-pc-windows-msvc` or `aarch64-pc-windows-msvc`:

```xlang
@library("ntoskrnl.exe") declare fn DbgPrint(format: *u8) -> u32

export(c) fn unload(driver: *void) { }

@entry fn driverEntry(driver: *void, registryPath: *void) -> i32 {
    *((driver as usize + 0x68) as **void) = unload as *void     // DRIVER_OBJECT.DriverUnload
    DbgPrint("hello from the kernel\n\0".ptr)
    return 0                                                    // STATUS_SUCCESS
}
```

```bash
xl build driver.xl --emit=driver --target x86_64-pc-windows-msvc -o driver.sys
```

- The entry takes nothing or two pointers, the `DRIVER_OBJECT` and the registry path, and returns an `NTSTATUS`. The `@init` functions run before it. The `@fini` functions run only when it returns an error, not when the driver is unloaded later.
- The stdlib is not part of a driver: its allocator and its output are user mode. Memory comes from the kernel (`ExAllocatePool2`), declared with `@library("ntoskrnl.exe")` as above.
- An import of a user-mode library such as `kernel32`, a `syscall`, a `--cpu` with AVX and a function with a stack frame over 12 KiB are errors.
- The image is for Windows 10 and later, and its checksum is filled in. `--integrity-check` sets the flag that some kernel callbacks require. Windows loads only a signed driver; signing is a separate step, and a test machine needs `bcdedit /set testsigning on`.

---

## Entry stub

For an executable, the compiler emits a small assembly stub as the OS entry symbol. The stub calls the compiler-generated `_xl_initAll` (which runs the `@init` functions in order), then the `@entry` function, then `_xl_finiAll` (which runs the `@fini` functions in reverse order), and exits with the `@entry` function's integer result (0 when it returns nothing). Stubs exist for Linux and macOS on x86_64 and aarch64 and for Windows on x86_64; the Windows stub exits through ntdll's `NtTerminateProcess` and also defines `__chkstk` and `_fltused`. Without an `@entry` function the build fails with `E0739`, so no stub is emitted for static libraries or object files.

---

## External symbols and native libraries

```
declare fn helper(x: i32) -> i32
@library("ntdll") declare fn NtTerminateProcess(handle: i64, status: i32) -> i32
```

- A `declare`d function that no module of the compilation defines produces warning `W0301`; the final link then fails with an undefined symbol unless something else supplies it.
- `@library("name")` works on all three OSes, and only for declarations that the program reaches (see "Reachability pruning" below):
  - Windows: the linker writes the import table for each named DLL (`<name>.dll`, lowercase) from the declared symbols, so no import library and no Windows SDK is needed.
  - macOS: a library that is not part of libSystem is searched in the `-L` directories, the SDK and `/usr/local/lib` (`libNAME.tbd`, `.dylib`, then `.a`); `@library("System")` binds to `libSystem`.
  - Linux: a static program takes `libNAME.a` from the `-L` directories; a shared library or a `--crt=dynamic` program takes `libNAME.so` first. A library found nowhere is an error.
- OS libraries may be declared in any stdlib area (for example `std/thread` may create a thread through a library call); user code reaches them only through stdlib functions.

## Reachability pruning

Before code generation the compiler removes every function and global that no root reaches (`src/hir/prune.xl` of xlc). The roots are `@entry`, every `@init` and `@fini` function, every `register(role)` function, the hooks codegen calls by name (`panic`, `alloc`, `free`, `unwind`), every vtable and interface method, the C-named memory functions kept by name (`memcpy`, `memmove`, `memset`, `memcmp`, `bcmp`, `bzero`), and, for libraries and objects, every `export` and `export(c)` symbol. An executable linked with prebuilt objects or libraries (`xlc main.xl peer.o`) keeps every `export(c)` function as well, since that code may call back into it. Everything else is kept only if reachable from a root through calls, function values, constructors, globals and cleanup bodies. The `@library` imports of the removed functions are never linked. The stdlib panic path writes through `sysWriteFile`, which does not reach the Windows socket code, so a program that does not use sockets does not import `ws2_32`.

---

## Static and shared output

- `--emit=static` writes the archive itself (GNU, BSD or COFF flavor by target OS).
- `--emit=shared` links a shared library (ELF `.so`, Mach-O `.dylib` or PE `.dll`); no entry stub is added.
- `--emit=header` writes a C header for `export`ed items.
- `export(c)` keeps a symbol name unmangled so C code can link to it, and it uses the target's C calling convention, so the header's by-value structs match the code: System V AMD64 ([psABI 3.2.3](https://gitlab.com/x86-psABIs/x86-64-ABI)) on Linux and macOS x86-64, [AAPCS64](https://github.com/ARM-software/abi-aa/blob/main/aapcs64/aapcs64.rst) on arm64, and the [Microsoft x64 convention](https://learn.microsoft.com/en-us/cpp/build/x64-calling-convention) on Windows x86-64. `declare` imports use the same convention.

---

## Related documents

| Document | Role |
|----------|------|
| [Language Reference](/language/) | `declare`, `@library`, `export(c)`, entry points |
| [The xl tool](/compiler/cli/) | `xl build`, the build environment |
| [Packages](/compiler/packages/) | Dependencies from git repositories |
