---
title: Readiness polling
---

An event loop blocks in one call that says which descriptors can be read or written without waiting. `std/sys` has two
forms of it, the same on every OS: the class `Poller`, and the functions `sysPollCreate`, `sysPollWatch` and `sysPollWait`.

| OS | Backend | Kernel interface | Watches |
|---|---|---|---|
| Linux | epoll | `epoll_create1`, `epoll_ctl`, `epoll_wait` (x86-64) or `epoll_pwait` (arm64) | any fd except a regular file |
| macOS | kqueue | `kqueue` 362, `kevent` 363 (XNU table) | any fd |
| Windows | WSAPoll | `WSAPoll` from ws2_32 | sockets only |

Sources: epoll uapi header `include/uapi/linux/eventpoll.h` (struct packed on x86-64 only); kqueue `bsd/sys/event.h`
(struct kevent, 32 bytes on 64-bit); WSAPoll on Microsoft Learn and the Winsock header constants.

## Poller

```xlang
from "std" import Vec
from "std/sys" import Poller

local poller = Poller()
poller.watch(fd, false, 1)              // report token 1 once fd can be read
local ready = Vec<usize>()
poller.wait(&ready, 1000)               // at most one second
for token in ready { handle(*token) }
```

| Method | Meaning |
|---|---|
| `isOpen()` | false when the OS refused to create the poller |
| `watch(fd, write, token)` | reports `token` once `fd` can be read, or written when `write`; false when the OS cannot watch `fd` |
| `unwatch(fd, write)` | takes a watch back |
| `wait(out, timeoutMs)` | appends the tokens of the ready watches to `out` and returns how many; -1 waits without a limit |
| `notify()` | makes the wait return early, or the next one when none is running; callable from every thread |

A watch is one-shot: once reported it is gone, and the caller watches again after handling it. Reading and writing of one
descriptor are two watches, so a connection can wait for both. End of file, a closed peer and an error count as ready, and the next
read or write tells which it was. Take back both watches of a descriptor before closing it.

A poller belongs to one thread. A thread that hands it work publishes the work first and calls `notify` after; the loop looks for
work after every `wait`. `notify` is an eventfd on Linux, `EVFILT_USER` on macOS and a loopback UDP socket on Windows.

## Poll sets

`sysPollCreate` makes a set, `sysPollWatch` asks for one event of a descriptor and `sysPollWait` waits. They are one-shot too. Here
a descriptor has one watch: a second one, for the other direction, replaces the first. On Windows the process can have 256.

## Non-blocking sockets

A loop works on descriptors that never wait by themselves.

| Function | Meaning |
|---|---|
| `sysSetNonBlocking(fd, on)` | switches the mode of a socket or a pipe end |
| `sysWouldBlock(r)` | whether a negative result only means "not yet" |
| `sysSocketError(fd)` | the outcome of a non-blocking `sysConnect`, once the socket can be written: 0 or a negative error |
| `sysShutdownWrite(fd)` | ends sending; the peer reads end of file |
| `sysBind(fd, &ip, port)` | gives a UDP socket its address |
| `sysSendTo(fd, buf, n, &ip, port)`, `sysRecvFrom(fd, buf, n, &ip, &port)` | one datagram |

An accepted connection inherits the mode of its listener on macOS and Windows and is blocking on Linux, so set it explicitly.
Failures are negative: an errno on Linux and macOS, a WSA error on Windows.

io_uring and IOCP are not used here. Both are completion models, which do not fit a readiness API.
