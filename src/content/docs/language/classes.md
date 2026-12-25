---
title: Classes
---

A `class` holds fields and methods, may derive from one base class, and carries a vptr. Everything here is also covered in the [language reference](/language/); this page collects the rules that belong to classes alone.

## Declaration

```xlang
class Animal {
    legs: i32

    fn init(self) {
        self.legs = 4
    }

    fn init(self, legs: i32) {
        self.legs = legs
    }

    virtual fn sound(self) -> i32 { return 1 }

    fn drop(self) { }
}

class Dog : Animal {
    tail: i32

    fn init(self, tail: i32) {
        // `Animal.init(self)`, the base `init` with no arguments, has already run here
        self.tail = tail
    }

    override fn sound(self) -> i32 { return 2 }
}
```

- A `class` has single inheritance (`class Dog : Animal`) and a vptr; `virtual` methods are replaced with `override`.
- Field names follow `camelCase`, type names `PascalCase`.
- A struct holds data only and has no methods; a class owns both. See [interface and enum](/language/#structs-classes-interfaces-and-enums) in the reference.

## Constructors and destructors

- A class may declare `fn init(self, params...)`. Constructors take their parameters after `self`, may be overloaded, and return nothing (`E0722` otherwise).
- A class may declare at most one `fn drop(self)`. A destructor takes only `self`, returns nothing, and is neither `virtual` nor `override` (`E0722` otherwise).
- `T(args)` builds a new object: it is zeroed, its vptr is set, then `init` runs on it. The `init` of a field's class does not run by itself: a field of class type that `init` leaves out stays zero bytes, and `W0779` reports it unless that class's own `init()` stores only zeros.
- A class **with** an `init`, or with a base class that declares one, cannot be built with a field literal; `T { ... }` and `new T { ... }` are then `E0723`. Any other class keeps the field literal.
- A derived class runs the `init` without arguments of the nearest base class that declares an `init`: a derived `init` runs it first, and `T()` of a derived class without an `init` runs it alone. When that base has constructors but none without arguments, the derived class is `E0722`, at its `init`, or at its name when it has none (it would otherwise be built zeroed).
- Inside an `init`, `self.f = v` on a droppable field is a raw store: the field holds zeroed memory there, so the old value is not dropped.

## Drop and moves

A class *needs drop* when it has a `drop` method, or a field or base class that needs drop. A tuple needs drop when one of its elements does. Such values are move-only.

- A local or by-value parameter that needs drop is dropped when its block ends or the function returns, last-in first-out, together with `defer`.
- The drop runs the user `drop` body, then the drop of each field that needs drop in reverse declaration order, then the base class drop. A tuple drops its elements in reverse order.
- Moving a droppable local by value (a `local` initializer, the right side of an assignment, a by-value argument, a tuple element, a `return` value) is a move, and its drop is cancelled. A temporary passes its ownership on.
- A local declared without a value (`local t: T`) owns nothing: the first `t = v` drops nothing. Any other use, such as `&t`, `t.f = v` or a method call, makes `t` own its zero bytes, so `drop` must accept zero bytes.
- When an operand panics, the finished ones are dropped: in `f(make(), g())` a panic in `g` drops the value of `make()`. The unfinished object of a `new` leaks.
- Moving a field, an element or `*p` by value is `E0720`; take its address instead.
- An inherent `impl T { fn name(self, ...) }` turns each method into the free function `T.name`. Bare `self` there means the target by value (`self: T`), the form operators take; `self: *T` spells the pointer form, which is what a struct method normally writes. Calling a by-value `self` method through a pointer would have to move the class out of the pointer, so the call is `E0781`: write `self: *T` in the impl, or call the method on an owned value. The same holds for an operator of the impl applied to `*p` (`*p + x`, `-*p`); a module-level operator that takes `*p` by value is `E0720`.
- A class or tuple that needs drop cannot be a struct field or a global (`E0721`); use a class field or a `*T` made with `new`. An array whose element type needs drop is also `E0721`, because arrays do not drop their elements. A droppable element belongs in a `Vec<T>`, which drops its elements when it is dropped.
- A class with a vptr drops through it: slot 0 of every vtable holds the drop of the class itself (a C++ virtual destructor), so `delete p` and `__builtin_drop(p)` through a base pointer run the drop of the real class. An `@repr(c)` hierarchy mirrors the C++ vtable and has no such slot.
- A class without a vptr drops statically. Dropping through a base pointer when some derived class has its own drop would skip that drop, so it is `E0766`: add a `virtual` method to the base, or drop through the derived type.
- `__builtin_read(p)` and `__builtin_write(p, v)` are the raw move and store through a pointer, with no move and no drop. They are what a container needs for its slots, and they are unchecked, like `*p`.

## Allocation

The compiler knows no allocator type and no allocator method names, only the registered `alloc` and `free` functions.

- `new T(args)` gets memory from the registered `alloc` and constructs in it.
- `new(p) T(args)` constructs in the memory `p` points at and allocates nothing (`E0709` when `p` is not a pointer).
- `delete p` runs the drop of the pointee when it needs drop, then releases the memory through the registered `free`.
- There is no explicit-allocator form of `delete`. To release memory from another allocator, call `__builtin_drop` and that allocator's `free` yourself.
- Without a registered `alloc`, `new T` is `E0501`; without a registered `free`, `delete p` is `E0501`. The stdlib registers both by default; see [Runtime](/compiler/runtime/).

## Generics

A class may take type parameters (`class Box<T> { ... }`). Each use with concrete type arguments creates a separate class with its own layout and vptr. A generic method cannot be `virtual` or `override` (`E0730`) and cannot be overloaded (`E0405`).
