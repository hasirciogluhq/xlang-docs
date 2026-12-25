---
title: Runtime
---

The compiler owns the language, types, layout, CPU primitives and compile-time facts. Everything that happens at run time is stdlib code: memory acquisition, the allocation policy, panic text and abort, I/O, threads, formatting. The only seam between the two is a `register(role)` function whose signature the compiler checks structurally.

## Roles

`register(role) decl` makes a declaration global and exported under a role. There are eight.

| Role | Signature | Called by |
|---|---|---|
| `panic` | `fn(msg: *u8) -> never` | every compiler failure path: an explicit `panic`, division by zero, a failed array bound, a format mismatch |
| `alloc` | `fn(size: usize, align: usize) -> *void` | `new T` |
| `free` | `fn(p: *void)` | `delete p` |
| `unwind` | `fn(i32, *usize, *u8)` | the landing pads of `try` |
| `personality` | `export(c) fn(record: *void, frame: usize, context: *void, dispatch: *void) -> i32` | Windows on x86-64 and arm64, for every frame with a `try` or a landing pad |
| `args` | `fn(argc: *i32) -> **u8` | the Windows entry, for an `@entry` that takes `argc` and `argv` |
| `test` | `fn(name: *u8, site: *u8, body: fn())` | a `--test` build, once per `@test` function, before the entry ([Inline tests](/compiler/testing/#inline-tests-test)) |
| `testMain` | `fn(argc: i32, argv: **u8) -> i32` | a `--test` build: the entry of the test program |

A declaration that does not fit its role is `E0503`; `register(start)` is an unknown role, also `E0503`.

Registrations override by group. The stdlib is group 1 and the user's program is group 2:

- a user registration of a role replaces the stdlib one;
- a stdlib registration never replaces a user one;
- two registrations of one role in the same group are `E0502`.

Using a feature whose role is unregistered is `E0501`: `new T` without `alloc`, `delete p` without `free`, `try` without `unwind` (or `personality`, on 64-bit Windows).

## Panic

```xlang
panic("something went wrong\n")
```

The stdlib `panic` writes the message to stderr and exits the process with status 134. A program that registers its own `panic` replaces this. `panic` is `-> never`: its body must end every path with an endless loop or another `-> never` call (such as the process exit), and a path that calls it needs no `return` after it.

`setPanicHook(on: fn(*u8))` names a function that gets the message of a panic no `try` catches, before the stdlib writes it: a crash reporter. When it returns, the panic goes on as without a hook. The hook must not wait for a lock, since the program may hold any. A panic in the hook ends the process without another call.

## Unwinding and `try`

A panic inside a `try` does not end the process. It continues in the `catch` block after the `defer` statements and drops of every frame between the panic and the `try` have run, innermost first, and the program goes on.

```xlang
try {
    work()
} catch e {
    println("failed: {}", e)
}
```

- `e` is a `*u8` pointing at the panic message. It points into a buffer owned by the `try` (255 bytes plus a NUL), so copy it to keep it past the `catch`.
- `catch` without a name is allowed. `panic(e)` inside a `catch` rethrows to the next enclosing `try`.
- Leaving the body normally, or with `return`, `break` or `continue`, skips the `catch`.

The compiler only emits landing pads, `try` snapshots and the pad table. The walker is stdlib code in `std/runtime/unwind`, registered with the `unwind` role.

### On 64-bit Windows

A program that registers a `personality` runs `try`, `defer` and panics on the exception handling of the system, and `unwind` is not used. The compiler names the function in the unwind record of every frame with a `try` or a landing pad; it has the signature of a language-specific handler and gets the frame, the landing pad and the `try`s of the function as its handler data. Everything else is the library's, so xlang, C and C++ frames unwind together.

The stdlib registers one (`std/runtime/seh`). Its panic is a C++ exception of the class `xlang::panic`, derived from `std::exception`:

- C++ catches a panic as `const std::exception &`, with the message in `what()`, and the destructors of the C++ frames between run.
- `catch` takes every C++ exception derived from `std::exception`, with its `what()` as the message.
- Any other exception, such as `throw 1` or an access violation, passes by `catch`. The cleanups of the xlang frames run when something above catches it.
- `cl.exe` with `/EHsc` takes it that `extern "C"` functions never throw, and leaves out destructors around calls to them. Build C++ code that calls xlang functions which may panic with `/EHs`.

### On the other targets

Unwinding walks frame pointers. A frame of foreign code (a C library callback, for example) therefore cannot be unwound, and every stack entry point must zero the frame pointer. See [Known limitations](/known-limitations/) for the remaining gaps.

Code that leaves frames without unwinding them, by setting the stack pointer back, calls `forgetTries(low, high)` with the bounds of the stack it gives up. A `try` that was active there would otherwise be found by a later panic. On 64-bit Windows it has nothing to do: a `try` is found by its frame.

## Memory

The compiler does not know allocators. It knows two registered functions: `new T` calls `alloc` with the size and alignment of `T`, and `delete p` calls `free`. `new(p) T` is placement into memory you already have and allocates nothing.

The stdlib registers `alloc` and `free` when the `default-allocator` feature is on (the default). They forward to `currentAllocator`, a plain exported global of `std/mem` whose type is the `Allocator` interface:

```xlang
interface Allocator {
    fn alloc(self, size: usize, align: usize) -> *void
    fn free(self, p: *void)
}
```

`Allocator` is ordinary stdlib code, not a builtin, and the compiler never names it. A program changes where memory comes from in either of two ways:

```xlang
// 1. replace the allocator the stdlib forwards to
@init fn boot() {
    currentAllocator = MyArena()
}

// 2. register its own roles (a user `alloc` must be paired with a user `free`)
register(alloc) fn myAlloc(size: usize, align: usize) -> *void { ... }
register(free) fn myFree(p: *void) { ... }
```

`memcpy`, `malloc` and `free` are not builtins; they are stdlib code in `std/mem`. `String` and `Vec<T>` allocate through `currentAllocator`, not through the registered `alloc`, so replacing the registered roles alone does not redirect them.
## Features

`--std-features` selects what the stdlib includes. Each feature becomes a `featureXxx` constant that `#if` can test, for example `featureDefaultAllocator`. Turning `-default-allocator` off removes the default `alloc` and `free` registrations, so a program must register its own.
