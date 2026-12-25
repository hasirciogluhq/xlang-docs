---
title: Regular expressions
---

`std/regex` matches regular expressions in time linear in the length of the text, whatever the pattern is. A pattern or a text from outside therefore cannot make a program hang. The syntax and the choice of matches are those of [RE2](https://github.com/google/re2/wiki/Syntax) and Go: of all matches the leftmost one, and among those the one that a backtracking engine would find first.

```xlang
from "std" import String, Result, Option, regexCompile, regexErrorText, println

@entry fn main() -> i32 {
    local pattern = String("(?P<user>\\w+)@(\\w+)\\.com")
    local text = String("ann@example.com, bob@test.com")
    switch regexCompile(&pattern) {
        case Result.Ok(re) {
            for m in re.findAll(&text) { println("{}", m.text(&text)) }
            local template = String("$2:${user}")
            println("{}", re.replaceAll(&text, &template))          // example:ann, test:bob
        }
        case Result.Err(e) { println("{} at {}", regexErrorText(e.kind), e.at) }
    }
    return 0
}
```

| Function | Meaning |
|---|---|
| `regexCompile(&pattern) -> Result<Regex, RegexError>` | compiles a pattern; the error has a `kind` (`RegexErrorKind`) and the position in the pattern |
| `regexEscape(&text)` | a pattern that matches exactly `text` |
| `regexErrorText(kind)` | an English text for an error |

| `Regex` method | Meaning |
|---|---|
| `isMatch(&text)` | whether the pattern matches anywhere in the text; the fastest question |
| `find(&text)`, `findFrom(&text, start)` | the first match as `Option<Match>` |
| `findAll(&text)` | every match, without overlaps |
| `captures(&text)`, `capturesAll(&text)` | the same with the groups, as `Captures` |
| `replace(&text, &template)`, `replaceAll(&text, &template)` | the text with the first or every match replaced; `$1`, `${1}`, `$name`, `${name}` and `$$` in the template |
| `replaceWith(&text, make)` | every match replaced by what the closure `make(captures)` returns |
| `split(&text)` | the parts between the matches |
| `groupCount()`, `groupIndex(&name)`, `pattern()` | facts about the pattern |

`Match` has `start` and `end` (byte offsets), `length()`, `isEmpty()` and `text(&text)`. `Captures` has `group(i)`, `text(&text, i)` and `length()`; group 0 is the whole match.

## Syntax

| Form | Meaning |
|---|---|
| `.` `[a-z]` `[^a-z]` | any character but a line feed; a class; its complement |
| `\d` `\w` `\s` `\D` `\W` `\S`, `[[:alpha:]]` | the Perl and POSIX classes, ASCII only |
| `x*` `x+` `x?` `x{n}` `x{n,}` `x{n,m}` | repetition, as long as possible; a `?` after it means as short as possible |
| `(x)` `(?:x)` `(?P<name>x)` `(?<name>x)` | a group; one that is not counted; a named one |
| `x\|y` | `x`, or else `y` |
| `^` `$` `\A` `\z` `\b` `\B` | start and end; of the text only; a word boundary (ASCII); none |
| `(?i)` `(?m)` `(?s)`, `(?i:x)`, `(?-i)` | ignore ASCII case; `^` and `$` at every line; `.` matches a line feed; for `x` only; off |
| `\n` `\t` `\x41` `\x{1F600}` `\Q...\E` | escapes; literal text |

Text and pattern are UTF-8, and one character is one code point. Back-references, look-around and `\p{...}` are refused as `Unsupported`. A counted repetition goes up to 1000, groups nest up to 200 deep, and a pattern compiles to at most 32768 instructions (`TooLarge`).
