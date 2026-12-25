---
title: Without an OS
---

A kernel, a boot stub or firmware (a target whose OS word is `none`) can use the parts of the stdlib that need no files, sockets or
threads. The program supplies what an OS would, through `std/sys`.

```xlang
from "std/sys" import bareSetPages, bareSetEntropy, bareSetClock, bareSetConsole

bareSetPages(mapPages, unmapPages)     // fn(usize) -> *void, fn(*void, usize)
bareSetEntropy(hardwareRandom)         // fn(*u8, usize) -> bool
bareSetClock(wallClock)                // fn() -> i64
bareSetConsole(serialWrite)            // fn(*u8, usize)
```

Call them once at boot, before the first use, before `_xl_initAll()` and before other CPUs run.

| Function | What it supplies | Without it |
|---|---|---|
| `bareSetPages(map, unmap)` | `map(size)` gives `size` zeroed bytes aligned to 4096, or nil. The allocator takes its memory from here | an allocation gives nil |
| `bareSetEntropy(fill)` | `fill(out, n)` writes `n` random bytes fit for keys and says whether it did | `sysRandom` is false, `randomBytes` panics |
| `bareSetClock(now)` | nanoseconds since 1970-01-01 UTC, negative while the time is not known | the time is -1 |
| `bareSetConsole(write)` | where a panic message goes | the message is lost |

Nothing weaker takes the place of a missing source. The entropy must come from a cryptographic source (RDSEED, RNDRRS, a hardware
generator, a seeded generator), never from a timer.

A lock that has to wait spins. An interrupt handler must not take a lock that the code it interrupted may hold; that includes
allocating memory.

## Building

Load the runtime and the allocator instead of the whole stdlib, and import the areas by name:

```
xlc kernel.xl --target x86_64-unknown-none -M std=<dir> --import std/runtime --import std/mem -DfeatureDefaultAllocator=true -o kernel
```

- **Works:** `std/crypto`, `std/str`, `std/mem`, `std/runtime`, and the areas built on them alone.
- **Needs an OS:** `import "std"` as a whole, and `std/thread` (threads), `std/net`, `std/http`, `std/io`, `std/os`.
- **Targets:** x86-64, arm64, and Cortex-M4F or M7 with an FPU (`thumbv7em-none-eabihf`). On Cortex-M there is no `randomF64`. A
  Cortex-M without an FPU does not compile, because the unwinder restores its registers.

`test/e2e/bare/x86_64.xl` in the xl-std repository is a complete kernel that QEMU boots.
