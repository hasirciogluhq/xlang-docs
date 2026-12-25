---
title: Messages (xl-ulak, xl-proto)
---

Two packages carry typed messages between programs, such as a server and its clients:

- [xl-ulak](https://github.com/hasirciogluhq/xl-ulak) defines the messages, checks them, and has a small binary format for xlang on both sides.
- [xl-proto](https://github.com/hasirciogluhq/xl-proto) writes and reads the same messages as Protobuf (proto3), for a side in another language, and converts `.proto` files in both directions.

Both are written in xlang alone and need `xlc` rc.19 or newer. Add them with `xl pkg add` ([Packages](/compiler/packages/)).

## A message

```xlang
from "std" import String, Vec, Option, Result, println
from "github.com/hasirciogluhq/xl-ulak" import ulak, encode, decode, create

@ulak(package = "app.v1", reserved = "6")
class User {
    @field(1) id: u64
    @field(2, min = 1, max = 64) name: String
    @field(3, value = 18, max = 150) age: i32
    @field(4) tags: Vec<String>
    @field(5) nick: Option<String>
    @skip visits: u64
}

@entry fn main() -> i32 {
    local user = create<User>()
    user.name = String("Ada")
    local bytes = encode(&user)
    switch decode<User>(&bytes) {
        case Result.Ok(u) { println("{} is {} years old", u.name.asStr(), u.age) }
        case Result.Err(p) { println("refused: {}", p.text().asStr()) }
    }
    return 0
}
```

`@ulak` writes the code for each field while the program is compiled, so nothing is looked up at run time. It writes calls of a builder, which a program can also make itself when a definition is only known at run time:

```xlang
catalog.add(Ulak("User").package("app.v1")
    .field(1, "id", u64Type())
    .field(2, "name", stringType().min(1).max(64))
    .build())
```

Both ways have the same options and the same bytes. The fields, options, enums, oneofs and unknown fields are listed in the [README of xl-ulak](https://github.com/hasirciogluhq/xl-ulak#fields).

## Which format

| | Ulak format | Protobuf |
|---|---|---|
| calls | `encode`, `decode` of xl-ulak | `protoEncode`, `protoDecode` of xl-proto |
| the other side | xlang | any language |
| specification | [docs/format.md](https://github.com/hasirciogluhq/xl-ulak/blob/main/docs/format.md) | [protobuf.dev](https://protobuf.dev/programming-guides/encoding/) |
| versions | the first byte names the version of the format | none on the wire |

In both, fields go by number: a program may add fields with new numbers and an older one still reads the message. The number of a removed field goes into `reserved`.

Decoding treats the input as hostile: lengths, depth, size, the number of elements and UTF-8 are checked, and `Limits` sets the bounds.

## .proto files

`protoFiles(&catalog)`, with `catalog` from `modelOf<User>()`, gives the `.proto` text of a message for programs in other languages. `examples/convert.xl` of xl-proto turns existing `.proto` files into an xlang module, and `parseProto` reads one at run time. Only proto3 is read.
