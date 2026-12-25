---
title: Addresses and name resolution
---

`std/net` has the address type for IPv4 and IPv6 and a DNS resolver. TCP and UDP sockets are calls of `std/sys`; [TLS](/std/tls/) and [HTTP](/std/http/) stand on both.

```xlang
from "std" import String, Option, parseIp, dnsResolve, connectAny, println

@entry fn main() -> i32 {
    local text = String("2001:DB8:0:0::1")
    switch parseIp(&text) {
        case Option.Some(ip) { println("{}", ip.withPort(443)) }     // [2001:db8::1]:443
        case Option.None { println("not an address") }
    }
    local host = String("example.com")
    local addrs = dnsResolve(&host)
    local fd = connectAny(&addrs, 80)          // the first address that accepts
    return fd < 0 ? 1 : 0
}
```

## `IpAddr`

An address of either version. An IPv4 address is held as its IPv4-mapped form (`::ffff:a.b.c.d`, [RFC 4291](https://www.rfc-editor.org/rfc/rfc4291) section 2.5.5.2) with `v6` false, so the 16 bytes compare for both versions.

| Function or method | Meaning |
|---|---|
| `parseIp(&text) -> Option<IpAddr>` | an IPv4 or IPv6 literal that is the whole text; a zone is a number (`fe80::1%2`) |
| `ipv4(v)` | the address `v` in host order (`127.0.0.1` is 2130706433) |
| `ipv6(&raw, at)` | the 16 bytes of `raw` from `at`, in network order |
| `ipv6Any()`, `ipv6Loopback()` | `::` and `::1` |
| `toString()`, `withPort(port)` | the canonical text ([RFC 5952](https://www.rfc-editor.org/rfc/rfc5952)), and `host:port` with brackets around an IPv6 address |
| `toV4()`, `unmap()`, `isMapped()` | the IPv4 value; the IPv4 address inside a mapped one |
| `isLoopback()`, `isUnspecified()`, `isLinkLocal()`, `isMulticast()` | the address classes |

## Name resolution

`dnsResolve(&name)` returns every address of a host name as a `Vec<IpAddr>`, in the order to try them, and an empty list when there is none. A literal is returned as it is. Names are looked up in the `hosts` file first, then asked from the name servers of the system (A and AAAA records, over UDP). `connectAny(&addrs, port)` connects to the first address that accepts, one after the other.

## Sockets

| Function (`std/sys`) | Meaning |
|---|---|
| `sysTcpSocket(v6)`, `sysUdpSocket(v6)` | a socket for one version; negative on failure, also on a host without IPv6 |
| `sysConnect(fd, &ip, port)` | connects |
| `sysListen(fd, &ip, port)` | binds and listens; a listener on `::` takes IPv4 clients too |
| `sysTcpAccept(fd)` | waits for a client |
| `sysLocalAddr(fd, &ip)`, `sysPeerAddr(fd, &ip)` | the address of this end or the other one; returns the port. An IPv4 client of a `::` listener is reported as IPv4 |
| `sysSetRecvTimeout(fd, ms)`, `sysSetSendTimeout(fd, ms)` | the longest wait of one read or write; 0 waits forever |
| `sysSetNoDelay(fd, on)` | sends small writes at once (`TCP_NODELAY`) |
