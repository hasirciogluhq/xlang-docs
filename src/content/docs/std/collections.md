---
title: Collections
---

`std/collections` holds the containers and the algorithms on them. The basic one is `Vec<T>`, a growable array.

```xlang
from "std" import Vec, println

@entry fn main() -> i32 {
    local v: Vec<i64> = Vec<i64>()
    v.push(10)
    v.push(20)
    v.push(30)
    println("length {}", v.length())
    println("first {}", *v.first())
    println("last {}", *v.last())
    v.set(1, 25)
    println("after set {}", *v.get(1))
    return 0
}
```

## Storage and ownership

- `Vec<T>` stores its elements **bitwise in slots**, in memory allocated through `currentAllocator`.
- The `Vec` owns the elements below its length, and each one is dropped exactly once: when it is replaced, removed or truncated, and when the `Vec` itself is dropped.
- `get`, `first` and `last` return a **pointer** to an element, so reading an element never copies it. `first` and `last` panic when the `Vec` is empty.
- `set` drops the old element and stores the new one. `push`, `insert` and `set` take their value **by move**.
- `pop`, `remove` and `swapRemove` return the removed element **by value**, so the caller owns it and drops it.
- Growth allocates `max(needed, 2 * capacity, 4)` slots and moves the existing elements into them.

## API

| Method | Meaning |
|---|---|
| `init()` | an empty `Vec`, no allocation |
| `length()`, `capacity()`, `isEmpty()` | size, allocated slots, emptiness |
| `get(i)`, `first()`, `last()` | a pointer to an element |
| `set(i, v)` | replace element `i`, dropping the old one |
| `push(v)` | append |
| `pop()` | remove and return the last element |
| `insert(i, v)`, `remove(i)`, `swapRemove(i)` | insert before `i`; remove at `i` keeping order; remove at `i` by swapping in the last element |
| `truncate(n)`, `clear()` | keep the first `n` elements; remove all |
| `reserve(n)` | ensure room for `n` elements |
| `retain(keep)` | keep the elements for which `keep(*T)` is true, in order, and drop the others; `keep` is a function or a closure: `v.retain(\|x\| *x > 0)` |
| `iter()` | the `VecIter<T>` behind `for x in v` and `for x, i in v`; each round yields a `*T` into the `Vec`, so `*x += 1` writes the element |

`v.clone()` returns an independent `Vec<T>` with the same elements in the same order. An element type that needs no drop is copied bitwise; an element type that needs drop is copied with the element's own `clone(self) -> T`, so the two vectors never share an element. The method is lowered only for the element types it is called with, so a `Vec` of a droppable type without `clone` is fine as long as it is not cloned.

## Panics

An index outside the elements panics with `Vec: index I out of range for length L`. `pop` on an empty `Vec` panics with `Vec: pop from empty vec`, and `first`/`last` with `Vec: first of empty vec` / `Vec: last of empty vec`.

## Sum types: `Option<T>` and `Result<T, E>`

`std/collections` also holds the two standard sum types. Both are ordinary generic payload enums, so a `switch` over
their variants is exhaustive and the live payload is dropped exactly once.

```xlang
from "std/collections/option" import Option
from "std/collections/result" import Result

enum Option<T> {
    None
    Some(T)
}

enum Result<T, E> {
    Ok(T)
    Err(E)
}
```

There is no need to write the early exit out by hand:

```xlang
local r: Result<i32, MyErr> = step()
local v: i32 = r?
```

`?` on a `Result` exits the caller with `Err(e)`; on an `Option` it exits with `None`.

`Option<T>` has `isSome`, `isNone`, `unwrap`, `expect(msg)`, `unwrapOr(fallback)`, `map(f)`, `andThen(f)`,
`okOr(err)` and `take(out)`; `Result<T, E>` has `isOk`, `isErr`, `unwrap`, `expect(msg)`, `unwrapOr(fallback)`,
`unwrapErr`, `map(f)`, `andThen(f)`, `mapErr(f)`, `okOption()` and `errOption()`, plus `takeOk(out)`
and `takeErr(out)`. The `take` methods write the payload through an `out` pointer and return whether that variant was live. After
`take` the `Option` is a `None`; after `takeOk` or `takeErr` returned true the `Result` holds zero
bytes: do not read it again.
`isSome`, `isNone`, `isOk` and `isErr` borrow the value, so testing a payload that needs drop does not
drop it.

## `Vec` and slice algorithms

`Vec<T>` also carries the usual sequence algorithms:

| Method | Meaning |
|---|---|
| `reverse()` | reverse in place |
| `sort()` | stable ascending sort by the element's `fn <` |
| `sortBy(cmp)` | stable sort by `fn(*T, *T) -> i32`, negative when the first is smaller |
| `sortUnstableBy(cmp)` | the same order in place, without a buffer; equal elements may trade places |
| `asSlice()`, `asMutSlice()` | the elements as a `[]T` or `[]mut T`, for the slice functions below |
| `binarySearch(&v)` | the index of `v` in a sorted vector, or `None` |
| `contains(&v)` | whether an element equals `v` |
| `indexOf(&v)` | the index of the first match, or `None` |
| `dedup()` | drop each element equal to the one before it |
| `retain(keep)` | keep the elements for which `keep(*T)` is true |

The operators read both elements through pointers, so `String` and `class` elements work like plain ones and
none is moved into a comparison. An element type without a `fn <` that `collections/vec` can see uses `sortBy`:
`strs.sortBy(compareString)`.

The same algorithms and more work on any `[]T`/`[]mut T`. Pass the type argument explicitly
(`sortSlice<i32>(a[..], cmp)`), because a generic parameter is not inferred from a slice. No function here
drops or clones an element, so all of them work for `String` and `class` elements too.

| Module | Functions |
|---|---|
| `std/collections/slice` | `reverseSlice`, `swapSlice`, `sortSlice`, `binarySearchSlice`, `containsSlice`, `indexOfSlice`, `indexOfBySlice`, `hasAdjacentDuplicates`, `dedupSlice` (moves the duplicates to the end and returns the count of the rest) |
| `std/collections/sort` | `sortUnstableSlice` (introsort), `partialSortSlice(s, k, cmp)` (the `k` smallest, sorted, at the front), `selectNthSlice(s, k, cmp)` (the element of rank `k` at index `k`), `isSortedSlice`, `radixSortU32`, `radixSortU64`, `mergeSorted(a, b, cmp)` (two sorted vectors into one) |
| `std/collections/search` | `lowerBoundSlice`, `upperBoundSlice`, `equalRangeSlice`, `partitionPointSlice`, `minIndexSlice`, `maxIndexSlice`, `partitionSlice`, `stablePartitionSlice`, `rotateSlice`, `nextPermutationSlice` |

`sortSlice` is the merge sort of `Vec.sortBy`: stable, `O(n log n)`, with one buffer of `n` elements.
`sortUnstableSlice`, `partialSortSlice` and `selectNthSlice` allocate nothing and have no quadratic input.

## Iterators

`std/collections/iter` holds the adaptors a `for` loop builds on: `mapIter`, `filterIter`,
`enumerateIter`, `zipIter` and `collect<T, I>(it)`, which drains an adaptor into a `Vec<T>`. Each
adaptor is a small struct with `next()`, so an iterator chain is a stack of structs, not a closure.

## Hash tables: `HashMap`, `HashSet`

`HashMap<K, V>` and `HashSet<T>` live in `std/collections/hashmap` and `std/collections/hashset`.
A key type implements the `HashKey` interface from `std/collections/hash`: `hashKey(seed)` folds the
key into a running hash, and `equalsKey(other)` compares it. The stdlib ships `I32Key`, `U64Key`,
`I64Key` and `String` as key types, because the language cannot implement an interface on a primitive.

```xlang
from "std/collections/hashmap" import HashMap
from "std/collections/hash" import I32Key

local m: HashMap<I32Key, i32> = HashMap<I32Key, i32>()
m.put(I32Key { v: 1 }, 10)
if m.get(I32Key { v: 1 }).isSome() { /* ... */ }
```

The default hasher is SipHash-1-3 with a random per-map seed (`std/collections/hash.siphash13`),
which resists the collision attack that makes a fixed hash a denial-of-service risk. `std/checksum`
keeps FNV, XXH64, Adler-32 and the CRCs for error detection and fingerprints; those are not for table keys.

Both types grow by doubling and probe linearly. `for kv in map` yields `(*K, *V)` and
`for k in set` yields `*T`; the order is the slot order, so it is **not** stable between inserts.

## Ordered and double-ended containers

| Type | Module | Order | Cost |
|---|---|---|---|
| `Deque<T>` | `std/collections/deque` | front or back | `O(1)` at either end |
| `BinaryHeap<T>` | `std/collections/binaryheap` | greatest first | `O(log n)` push and pop |
| `BTreeMap<K, V>` | `std/collections/btreemap` | key order | `O(log n)` lookup, `O(n)` insert |

`Deque` is a ring buffer: `pushBack`/`pushFront` and `popBack`/`popFront` all cost `O(1)`, with one
`O(n)` copy when it doubles. `BinaryHeap` is a max-heap and takes its comparator in `init`, so it
works for any element type: `BinaryHeap<i32>(cmp)`. `BTreeMap` keeps its entries sorted by a
comparator and iterates in key order, which is the reason to pick it over `HashMap` when the output
must be deterministic.

All three take a `fn(*T, *T) -> i32` comparator rather than relying on `fn <`, so a droppable key or
element works.

## Integers as elements: `BitSet`, `UnionFind`, `Graph`

These three work on the integers from 0 up to a bound. What an integer stands for is the caller's: usually an
index into a `Vec`.

| Type | Holds | Methods |
|---|---|---|
| `BitSet(size)` | a set of integers below `size`, one bit each | `add`, `remove`, `contains`, `length`, `nextFrom`, `unite`, `intersect`, `subtract`, `equals`, `isSubsetOf`, `fill`, `clear`; `for x in set` is ascending |
| `UnionFind(n)` | disjoint groups that can only be joined | `join`, `joined`, `find`, `sizeOfGroup`, `groups` |
| `Graph(nodes)` | a directed graph with a `u64` weight per edge | below |

```xlang
from "std" import Option, Vec
from "std/collections" import Graph

// An edge goes from a module to one that needs it.
local g: Graph = Graph(3)
g.addEdge(2, 1, 0)
g.addEdge(1, 0, 0)
local order: Option<Vec<usize>> = g.topoSort()     // 2, 1, 0
```

| `Graph` method | Result |
|---|---|
| `addNode()`, `addEdge(source, to, weight)`, `connect(a, b, weight)` | build the graph; `connect` adds both directions |
| `edgesOf(node)`, `edge(number)` | the edges that leave a node, and one edge by number |
| `bfs(start)` | hops to each node, `-1` when unreachable |
| `dfs(start)` | the reachable nodes in depth-first order |
| `topoSort()` | every node before the nodes it leads to, or `None` when there is a cycle |
| `findCycle()` | the nodes of one cycle, empty when there is none |
| `stronglyConnected()` | the groups of nodes that reach each other |
| `dijkstra(start)` | a `ShortestPaths` with `cost(node)` and `path(node)` |
| `minSpanningForest()` | the edge numbers of a cheapest set that keeps everything connected |

No walk recurses, so the depth of a graph is not limited by the stack.

## Owned pointers: `Box`, `Rc`, `Arc`

| Type | Module | Owners | Free style |
|---|---|---|---|
| `Box<T>` | `std/collections/box` | one | `boxOf(v)`, `get`, `take` |
| `Rc<T>` | `std/collections/rc` | many, one thread | `rcOf(v)`, `clone`, `strongCount` |
| `Arc<T>` | `std/collections/arc` | many, any thread | `arcOf(v)`, `clone`, `strongCount` |

`Box` is a single owned heap value: `boxOf(v)` moves `v` onto the heap, `get()` borrows it, and
`take()` moves it back out. `Rc` and `Arc` keep a reference count beside the value in one heap block;
the last handle drops the value and frees the block. `Rc` uses a plain count and is single-threaded;
`Arc` uses the atomic builtins (`__builtin_atomicAdd` with `MemoryOrder.acqRel`) and may be cloned
and dropped from any thread.
