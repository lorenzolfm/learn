# Borrowing

The [Ownership](ownership.md) chapter ends with a neat system: every value has one owner, and when the owner goes away so does the value. The problem is that, with only that, using a value means giving it away. If you want a function to look at your `String`, you have to move it in and hope the function is kind enough to hand it back:

```rust
fn main() {
    let s = String::from("hello");
    let (s, n) = count(s); // give it away, get it back
    println!("{s} has {n} letters");
}

fn count(s: String) -> (String, usize) {
    let n = s.len();
    (s, n)
}
```

It works, but nobody wants to write code like that. What we want is to let someone use a value for a while without making them its owner. That's **borrowing**.

## References

You borrow a value by creating a **reference** to it. `&s` reads as "a reference to `s`", and `&String` is the type of a reference to a `String`:

<div class="scene" data-scene="borrow">

```rust
fn main() {
    let s = String::from("hello");
    let n = count(&s);
    println!("{s} has {n} letters");
}

fn count(r: &String) -> usize {
    r.len()
}
```

```text
   stack frame of main               heap
 +----------------------+        +---+---+---+---+---+
 | s.ptr  --------------+------> | h | e | l | l | o |
 | s.len: 5             | <--+   +---+---+---+---+---+
 | s.cap: 5             |    |
 | n: ?                 |    |
 +----------------------+    |
   stack frame of count      |
 +----------------------+    |
 | r  ------------------+----+
 +----------------------+
```

</div>

At runtime, a reference is just a pointer: the address of the value[^wide]. You can check that:

```rust
fn main() {
    let s = String::from("hello");
    let r = &s;

    println!("s lives at {:p}, its buffer at {:p}", &s, s.as_ptr());
    println!("r holds    {:p}", r);
    println!("s takes {} bytes, r takes {}", size_of_val(&s), size_of_val(&r));
}
```

```console
$ cargo run
s lives at 0x7ffc4b3dbfb0, its buffer at 0x574922802d50
r holds    0x7ffc4b3dbfb0
s takes 24 bytes, r takes 8
```

* `r` holds the address of `s`, not the address of the buffer. To get to the letters you follow two pointers.
* `r` doesn't own the `String`. When `r` goes out of scope, nothing gets dropped.

In memory, that's the same thing as a pointer in C. The difference is that the Rust compiler keeps track of every reference and checks that you're using it correctly.

## The Rules

There are two kinds of references:

* `&T` is a **shared reference**. You can read through it.
* `&mut T` is a **mutable reference**. You can read and write through it.

And two rules:

1. At any given time, you can have either any number of shared references or a single mutable one. Never both.
2. A reference can never outlive the value it refers to.

The second one is the way out of the dangling pointers from the [Memory](../fundamentals/memory.md#its-always-the-same-bug) chapter, and it deserves a page of its own. This page is about the first.

The names "immutable" and "mutable" are what you'll see in compiler errors, but I find it easier to think of them as **shared** and **exclusive**. A `&T` means other people may be looking at the value right now. A `&mut T` means that nobody else is.

That also explains why you can copy one and not the other. `&T` is `Copy`: one more reader doesn't hurt anybody. `&mut T` isn't, since a copy would mean two exclusive references to the same value.

## Many Readers or One Writer

If you've ever dealt with threads the rule sounds familiar: two threads touching the same data, with at least one of them writing, is a data race. But why would a program with a single thread need it?

Because of things like this:

<div class="scene" data-scene="push">

```rust
fn main() {
    let mut v = vec![1, 2, 3, 4];
    let first = &v[0];
    v.push(5);
    println!("{first}");
}
```

</div>

Nothing in this code looks dangerous, we're not even freeing anything. But a `Vec` that runs out of room has to move its elements to a bigger chunk and give the old one back, and `first` is still pointing at the old one. Rust refuses to compile it:

```text
error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable
 --> src/main.rs:4:5
  |
3 |     let first = &v[0];
  |                  - immutable borrow occurs here
4 |     v.push(5);
  |     ^^^^^^^^^ mutable borrow occurs here
5 |     println!("{first}");
  |                ----- immutable borrow later used here
```

The interesting part is that the compiler doesn't know that `push` might reallocate. All it sees is that `push` takes a `&mut self`, which means it needs exclusive access to the `Vec`, and that `first` is still going to be used. That's enough to refuse the program.

C, on the other hand, compiles it just fine. Here's roughly what `push` does, written by hand:

```c
#include <stdio.h>
#include <stdlib.h>

int main(void) {
    int *v = malloc(4 * sizeof(int));
    v[0] = 1;
    int *first = &v[0];

    int *w = malloc(8 * sizeof(int));     // a bigger chunk
    w[0] = v[0];                          // copy the element across
    free(v);                              // give the old chunk back

    int *other = malloc(4 * sizeof(int)); // someone else gets it
    other[0] = 99;

    printf("w[0] = %d, *first = %d\n", w[0], *first);
}
```

```console
$ gcc -O0 -o push push.c
$ ./push
w[0] = 1, *first = 99
```

It's the same bug from the Memory chapter: the chunk was freed and the pointer didn't know about it.

### When does a borrow end?

Look at the last line of the compiler error: "immutable borrow **later used** here". A borrow doesn't last until the closing brace. It lasts until the last time the reference is used. Swap two lines and the program compiles:

```rust
fn main() {
    let mut v = vec![1, 2, 3, 4];
    let first = &v[0];
    println!("{first}"); // last use of first: the borrow ends here
    v.push(5);           // nobody is looking anymore
    println!("{v:?}");
}
```

`first` is still in scope when we call `push`. It doesn't matter, because nobody is ever going to read through it again.

## What the Compiler Gets Out of It

The rule also helps the compiler generate better code, because it can rely on things that a C compiler can't. Take this function:

```rust
pub fn add_twice(total: &mut i64, x: &i64) {
    *total += *x;
    *total += *x;
}
```

And the same thing in C:

```c
void add_twice(long *total, const long *x) {
    *total += *x;
    *total += *x;
}
```

They look identical, but they don't compile to the same thing. This is what comes out with optimizations on:

```text
Rust (rustc -O)                       C (gcc -O2)

mov  rax, qword ptr [rsi]   read x    mov  rax, QWORD PTR [rsi]   read x
add  rax, rax               double    add  rax, QWORD PTR [rdi]   add total
add  qword ptr [rdi], rax   write     mov  QWORD PTR [rdi], rax   write total
ret                                   add  rax, QWORD PTR [rsi]   read x again
                                      mov  QWORD PTR [rdi], rax   write total again
                                      ret
```

C has to read `x` twice, because someone could call `add_twice(&n, &n)`. Then `total` and `x` are the same address, and the first write changes `x`. With `n = 5` the right answer is 20: 5 + 5 is 10, and 10 + 10 is 20. Adding the double of the original `x` would give 15, which is wrong.

In Rust, `total` is a `&mut`, so nothing else can point at the same place. `x` can't change halfway through, so reading it once is enough. And if you try to call `add_twice(&mut n, &n)`, it doesn't compile.

> In C you can make the same promise with the `restrict` keyword. The difference is that nobody checks if you're telling the truth.

## Moving Out of a Borrow

A `&mut` lets you do almost everything the owner can do. One thing you can't do is move the value out:

```rust
struct Player {
    name: String,
}

fn steal(p: &mut Player) -> String {
    p.name
}
```

```text
error[E0507]: cannot move out of `p.name` which is behind a mutable reference
 --> src/main.rs:6:5
  |
6 |     p.name
  |     ^^^^^^ move occurs because `p.name` has type `String`, which does not implement the `Copy` trait
```

A move leaves the source uninitialized. When the source is your own variable that's fine, since the compiler knows it and won't drop it. But here the source belongs to someone else. The owner lent you a `Player` with a name and expects to get back a `Player` with a name. It'll drop that `String` at some point, and if you had taken it, that would be a double free.

So you can take the value, as long as you **leave another one in its place**. The standard library has three functions for that, all in `std::mem`:

* `take(r)` leaves the type's default value. For a `String` that's an empty one.
* `replace(r, new)` leaves the value you give it.
* `swap(a, b)` exchanges the values behind two mutable references.

<div class="scene" data-scene="take">

```rust
fn main() {
    let mut a = String::from("hello");
    let r = &mut a;
    let taken = std::mem::take(r);
    println!("taken: {taken:?}, a: {a:?}");
}
```

```console
$ cargo run
taken: "hello", a: ""
```

</div>

None of them touches the heap here. They're moves, so it's the same 24 bytes going from one place to another, and an empty `String` doesn't allocate anything.

If the type is an `Option`, there's a shortcut you'll see everywhere: `opt.take()` gives you what's inside and leaves a `None` behind.

## Interior Mutability

Sometimes the rule is too strict. You have a value that many parts of the program need to share, and one of them needs to change it from time to time: a counter, a cache. With only `&T` and `&mut T` you're stuck, because sharing means nobody can write.

For those cases there are types that let you change what's inside them through a shared reference. That's called **interior mutability**. The rule still applies to them, but each type has its own way of enforcing it.

### Cell

A `Cell` never gives you a reference to what's inside, at least not through a `&Cell`. You can only put values in and get values out:

```rust
use std::cell::Cell;

fn main() {
    let hits = Cell::new(0);
    let a = &hits;
    let b = &hits;

    a.set(a.get() + 1);
    b.set(b.get() + 1);
    println!("{}", hits.get());
}
```

```console
$ cargo run
2
```

If nobody can hold a reference to what's inside, then changing it can't invalidate anything. `get` copies the value out, so it only works for `Copy` types. For the others there's `replace` and `take`, which work just like the ones in `std::mem`. It costs nothing at runtime.

### RefCell

A `RefCell` does give you references to the inside, but it keeps count of them. It applies the same rule, many readers or one writer, except that it's **checked at runtime**:

```rust
use std::cell::RefCell;

fn main() {
    let names = RefCell::new(vec!["ana"]);

    let reader = names.borrow();
    names.borrow_mut().push("bia"); // reader is still looking
    println!("{reader:?}");
}
```

This compiles, but it panics when we run it:

```console
$ cargo run
thread 'main' (2017824) panicked at src/main.rs:7:11:
RefCell already borrowed
```

<div class="scene" data-scene="refcell"></div>

Notice that here a borrow doesn't end at its last use. `borrow` returns a guard, and the counter only goes down when that guard is **dropped**, usually at the closing brace.

### And the threads?

`Cell` and `RefCell` can't be shared between threads. Nothing about them is synchronized, so the compiler won't let you. For that there are the atomics and `Mutex`, and the idea is the same: a `Mutex` hands out exclusive access through a shared reference. If someone else has it, you wait instead of panicking.

|           | How it keeps the rule | When you break it | Cost |
|-----------|-----------------------|-------------------|------|
| `&` and `&mut` | the compiler checks | it doesn't compile | none |
| `Cell`    | no references to the inside | you can't | none |
| `RefCell` | counts borrows at runtime | it panics | a counter |
| `Mutex`   | one at a time, across threads | you wait | a lock |

Under the hood `Cell`, `RefCell` and `Mutex` are all built on `UnsafeCell`, the one type that tells the compiler "this can change behind a shared reference, don't assume it won't".

## Summary

* **Borrowing is using a value without owning it.** A reference is just the address of the value, and when it goes away nothing gets dropped.
* **Many readers or one writer, never both.** `&T` is shared, `&mut T` is exclusive. That's why the first is `Copy` and the second isn't.
* **The rule matters even with a single thread.** Changing a value can invalidate what others are pointing at, like a `push` that moves the elements of a `Vec`.
* **A borrow lasts until its last use**, not until the closing brace.
* **Exclusivity makes code faster.** If nobody else can change a value, the compiler can read it once and trust it.
* **You can't leave a hole behind a `&mut`.** To take a value out, put another in its place: `mem::take`, `mem::replace` or `mem::swap`.
* **Interior mutability lets you change a value through a shared reference.** The rule still applies: `Cell` never lets you point inside, `RefCell` counts at runtime and panics, `Mutex` makes you wait.

[^wide]: Some references carry a second word next to the address. A `&[T]` or a `&str` also needs the length, and a `&dyn Trait` needs to know which methods to call.
