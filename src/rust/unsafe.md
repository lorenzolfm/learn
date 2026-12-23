# Unsafe

The compiler only accepts a program when it can prove that the program follows the rules. That's how it stops the dangling pointers of the [Memory](../fundamentals/memory.md) chapter, and it's also a limitation: some programs are perfectly fine and the compiler has no way of proving it.

`Vec` is one of them. It has to write into memory that nobody has written to yet, and keep track of which part of it holds elements. `Cell` and `RefCell` from the [Borrowing](borrowing.md#interior-mutability) chapter change a value behind a shared reference. All of them are correct, and none of them could work the way they do with only what we've seen so far.

For those cases there's `unsafe`. With it you tell the compiler: "you can't check this part, so I did".

The name makes it sound like a switch that turns Rust into C, or a label for bad code. It's neither, and most of this page is about what it actually means.

## What It Lets You Do

Inside an `unsafe` block you can do everything you can do outside of it, plus these:

1. Read or write through a **raw pointer**.
2. Call an `unsafe` function, and that includes most functions written in other languages.
3. Read or write a `static mut`, a global variable that anyone can change.
4. Read a field of a `union`.
5. Call a function that needs CPU instructions your caller may not have (`#[target_feature]`).

That's the whole list of operations. There are also a few declarations that need the keyword, like `unsafe impl`, and we'll get to them.

A raw pointer is what you'd call a pointer in C: `*const T` if you only want to read through it, `*mut T` if you also want to write. You make one with `&raw const x` or `&raw mut x`. Unlike a reference, it can be null, it can dangle, and you can have as many as you want to the same value. That's why making one is safe, but using it isn't:

```rust,ignore
fn main() {
    let n = 5;
    let p = &raw const n;
    println!("{}", *p);
}
```

```text
error[E0133]: dereference of raw pointer is unsafe and requires unsafe block
 --> src/main.rs:4:20
  |
4 |     println!("{}", *p);
  |                    ^^ dereference of raw pointer
```

### The borrow checker stays on

Notice what's not on the list: turning off the checks. Here's the `push` example from the Borrowing chapter, this time with `unsafe` around it:

```rust,ignore
fn main() {
    let mut v = vec![1, 2, 3, 4];
    unsafe {
        let first = &v[0];
        v.push(5);
        println!("{first}");
    }
}
```

```text
warning: unnecessary `unsafe` block
 --> src/main.rs:3:5
  |
3 |     unsafe {
  |     ^^^^^^ unnecessary `unsafe` block

error[E0502]: cannot borrow `v` as mutable because it is also borrowed as immutable
 --> src/main.rs:5:9
  |
4 |         let first = &v[0];
  |                      - immutable borrow occurs here
5 |         v.push(5);
  |         ^^^^^^^^^ mutable borrow occurs here
6 |         println!("{first}");
  |                    ----- immutable borrow later used here
```

It's the same error as before, and the compiler even complains that the block is useless. References are checked everywhere, and so are types, moves and private fields. What `unsafe` gives you is access to raw pointers, and those were never checked in the first place.

So **the rules are the same inside and outside of the block**. A dangling read is forbidden in both. The only thing that changes is who makes sure it doesn't happen: outside it's the compiler, inside it's you.

## One Word, Two Meanings

`unsafe` shows up in front of functions, blocks, traits and `impl`s, and it doesn't always mean the same thing. Sometimes it **sets a condition** and sometimes it **says a condition is met**:

| Sets a condition | Says it's met |
|------------------|---------------|
| `unsafe fn`: "only call me if..." | `unsafe { }`: "I checked, it's fine to do this here" |
| `unsafe trait`: "only implement me if..." | `unsafe impl`: "I checked, my type qualifies" |

The two sides always come in pairs. Here's a function that reads a list without checking the position, and another one that uses it:

<div class="scene" data-scene="duty">

```rust
unsafe fn at(v: &[u8], i: usize) -> u8 {
    // SAFETY: the caller checked `i`.
    unsafe { *v.as_ptr().add(i) }
}

fn last(v: &[u8]) -> Option<u8> {
    if v.is_empty() {
        return None;
    }
    // SAFETY: `v` isn't empty.
    Some(unsafe { at(v, v.len() - 1) })
}

fn main() {
    println!("{:?}", last(&[3, 2, 1]));
}
```

```console
$ cargo run
Some(1)
```

</div>

* `at` is an `unsafe fn` because there are arguments that make it go wrong. The compiler can't express "less than the length" in a type, so the condition goes in the documentation.
* `last` is a normal function. It uses `unsafe` inside, but there's no argument that makes it go wrong, so whoever calls it doesn't need to know. When that's true for every possible caller, we say that the function is **sound**.

If a safe function can be made to go wrong by safe code, it's **unsound**, and that's a bug in the function. The caller is never to blame.

Since the compiler doesn't check the conditions, people write them down. An `unsafe fn` gets a `# Safety` section in its docs with what the caller has to guarantee, and every `unsafe` block gets a `// SAFETY:` comment with the reason why it's guaranteed. They're only comments, but they're the first thing to read when something breaks.

```rust,ignore
/// Returns the element at position `i`.
///
/// # Safety
///
/// `i` must be less than `v.len()`.
unsafe fn at(v: &[u8], i: usize) -> u8 { /* ... */ }
```

### What changed in the 2024 edition

The two meanings used to be mixed up in some places. The 2024 edition cleaned that up:

* **The body of an `unsafe fn` is no longer one big `unsafe` block.** The `fn` sets a condition for the caller, and you still have to write a block where you rely on it. Without one you get a warning.
* **`extern` blocks need the keyword.** `unsafe extern "C"` means that you checked the signatures against the C ones, since the compiler can't. In exchange, you can mark a function in there as `safe`, and then calling it doesn't need a block.
* **Some attributes need it too.** `#[no_mangle]` can make your function replace another one that has the same name, so now it's `#[unsafe(no_mangle)]`.
* **References to a `static mut` are an error by default.** It's too easy to end up with two of them. Take a raw pointer with `&raw const` or `&raw mut` instead, or better, use an atomic or a `Mutex`.

## Undefined Behavior

So what happens when a condition isn't met? The [Memory](../fundamentals/memory.md#pop-does-not-delete) chapter called it **undefined behavior** and showed programs that read the wrong number. That's the mild version.

Undefined behavior isn't a kind of crash, and it isn't "whatever the hardware does". It's a contract. You promise that some things will never happen, and in return the compiler promises that the program does what the code says. The compiler then uses your promise to generate better code. If you break it, there's no promise left on the other side either.

Take this function. It checks if the item exists, reads the price without a bounds check, and only then looks at the result of the check:

<div class="scene" data-scene="prune">

```rust
fn lookup(i: usize) {
    let prices = [30, 20, 10];
    let exists = i < 3;

    let price = unsafe {
        *prices.get_unchecked(i)
    };

    if exists {
        println!("item {i}: {price}");
    } else {
        println!("no item {i}");
    }
}

fn main() {
    let i = std::env::args().nth(1);
    lookup(i.unwrap().parse().unwrap());
}
```

</div>

You might expect a wrong price to be read and then ignored, since the `if` is right there. This is what we get with optimizations on:

```console
$ cargo run --release -- 1
item 1: 20
$ cargo run --release -- 7
item 7: 0
```

There's no item 7. The program says there is, and that it's free. The bad read made a different line do the wrong thing, and that line is perfectly safe code. In fact the message isn't even in the program anymore:

```console
$ strings target/debug/lookup | grep "no item"
no item
$ strings target/release/lookup | grep "no item"
$
```

This is why "it only affects that line" doesn't work as an argument. Once there's undefined behavior, nothing the program does means anything, and that includes what it does **before** getting to the bad line. The comparison comes first in the code, and it's still the one that disappeared.

> Without `--release` this program doesn't print anything, it aborts: "unsafe precondition(s) violated: slice::get_unchecked requires that the index is within the slice". In debug builds the standard library checks some of the conditions of its own functions. It's a great help, but it only covers some of them, and the message itself says not to rely on it.

### The usual suspects

The Rust Reference has the [full list](https://doc.rust-lang.org/reference/behavior-considered-undefined.html), with a warning that it may still change. These are the ones you're most likely to run into:

* Reading or writing through a pointer that's dangling, out of bounds or not aligned for its type.
* Breaking the rule of the references: changing what a `&T` points at, or having anything else use what a `&mut T` points at, while they're in use. `UnsafeCell` is the exception for `&T`.
* Making a value that its type doesn't allow, like a `bool` that isn't 0 or 1, or a reference that's null.
* Reading memory that nobody has written to, as if it had a number in it.
* Data races: two threads using the same memory at the same time without synchronization, with at least one of them writing.
* Calling a function with the wrong signature.

And these are **not** undefined behavior, even if you don't want them: leaking memory, deadlocks, integer overflow and panics. You can get all of them in safe Rust.

## It Worked When I Ran It

In the Borrowing chapter we saw `add_twice`, and that calling it with the same number twice doesn't compile. With raw pointers in the middle, it does:

<div class="scene" data-scene="twice">

```rust
fn add_twice(total: &mut i64, x: &i64) {
    *total += *x;
    *total += *x;
}

fn main() {
    let mut n = 5;
    let p = &raw mut n;
    unsafe { add_twice(&mut *p, &*p) };
    println!("{n}");
}
```

```console
$ cargo run
20
$ cargo run --release
15
```

</div>

If you had only tried the first command, you'd say the code works. It prints the right answer, there's no crash and no warning. The bug was there all along, and all it took to see it was another flag. It could just as well have been a new version of the compiler, or an innocent change in another function.

So a test that passes doesn't prove that there's no undefined behavior. It proves that this compiler, with these flags, didn't take advantage of it.

The mistake here is `&mut *p` next to `&*p`. A raw pointer has no rules about sharing, but **a reference made from one is a normal reference**. It still means "nobody else is touching this", and since the compiler lost track of where it came from, keeping that true is your job. If the two really can be the same place, stay with raw pointers all the way:

```rust
unsafe fn add_twice(total: *mut i64, x: *const i64) {
    unsafe {
        *total += *x;
        *total += *x;
    }
}

fn main() {
    let mut n = 5;
    let p = &raw mut n;
    unsafe { add_twice(p, p) };
    println!("{n}");
}
```

```console
$ cargo run --release
20
```

## A Pointer Is More Than an Address

If you print a raw pointer you get a number, and in the machine code that's all it is. It's tempting to conclude that two pointers with the same number are the same pointer. For the compiler they aren't.

Every pointer comes from somewhere: a variable, a `Box`, an array. It's only allowed to touch that memory, for as long as it's alive. That permission is called **provenance**, and it follows the pointer around when you copy it or do arithmetic with it. It doesn't take any space at runtime. It only exists in the rules of the language, and the optimizer uses those rules.

Here we take a pointer to `a` and give it the address of `b`:

<div class="scene" data-scene="permit">

```rust
fn main() {
    let mut a = 1;
    let mut b = 0;

    let q = &raw mut b;
    let p = &raw mut a;
    let p = p.with_addr(q.addr()); // the address of b

    let (x, y) = unsafe {
        *q = 2;
        *p = 99;
        (*p, *q)
    };
    println!("p {p:p} reads {x}");
    println!("q {q:p} reads {y}");
}
```

```console
$ cargo run --release
p 0x7fffebaa499c reads 99
q 0x7fffebaa499c reads 2
```

</div>

Read that output again: it's the same address, read at the same moment, with two different values in it. In a debug build both of them read 99.

The compiler isn't being difficult. If any pointer could end up at `b` just by having the right number, then a write through any pointer could change any variable, and the compiler would have to read everything from memory again after each one.

In practice this matters when you turn pointers into integers and back. When you need to play with the address, to hide a flag in the lowest bit for example, use `addr`, `with_addr` and `map_addr`. They change the number and keep the permission. A plain `as usize` and back also exists, but then the compiler has to guess which permission you meant.

> The permission also ends. Free a `Box`, allocate another one, and you may get the same address back. The old pointer still can't be used, no matter what the number says.

## A Safe Box Around It

Nobody wants to think about any of this every time they need a list. The way out is to put the `unsafe` in one place and build functions around it that can't be misused. That's what `Vec` is: plenty of `unsafe` inside, and none for you.

Let's build something small. A playlist has some songs, and it knows which one is playing:

```rust
mod playlist {
    // Always true: `now` is the position of a song.
    // In other words, now < songs.len().
    pub struct Playlist {
        songs: Vec<String>,
        now: usize,
    }

    impl Playlist {
        pub fn new(first: &str) -> Self {
            Self { songs: vec![first.to_string()], now: 0 }
        }

        pub fn add(&mut self, song: &str) {
            self.songs.push(song.to_string());
        }

        pub fn skip(&mut self) {
            self.now = (self.now + 1) % self.songs.len();
        }

        pub fn playing(&self) -> &str {
            // SAFETY: `now` is always the position of a song.
            unsafe { self.songs.get_unchecked(self.now) }
        }
    }
}

fn main() {
    let mut p = playlist::Playlist::new("Wave");
    p.add("Luiza");
    p.skip();
    println!("{}", p.playing());
}
```

```console
$ cargo run
Luiza
```

(In real code you'd write `&self.songs[self.now]` and go do something else, since a bounds check is very cheap. But this way the example fits on the page.)

The comment at the top is the important part. Something that's always true about a type is called an **invariant**, and the `unsafe` block depends on this one. `new` starts with one song, so it's true from the beginning. `add` only makes the list longer. `skip` wraps around at the end. And `now` is private, so nobody else can change it:

```rust,ignore
p.now = 9;
```

```text
error[E0616]: field `now` of struct `Playlist` is private
  --> src/main.rs:34:7
   |
34 |     p.now = 9;
   |       ^^^ private field
```

### Breaking it without writing `unsafe`

A few months later somebody needs to remove a song, and adds this to the `impl`:

```rust,ignore
pub fn remove_last(&mut self) {
    self.songs.pop();
}
```

There's nothing suspicious about it. It's one line, it's safe code, and it doesn't go anywhere near the `unsafe` block.

<div class="scene" data-scene="playlist">

```text
             now   songs                 now < songs.len()
 before       1    | Wave | Luiza |      1 < 2, fine
 remove_last  1    | Wave |              1 < 1, not true anymore
 playing      1    | Wave | (freed) |    reads a song that isn't there
```

</div>

This is what happens when you add a `remove_last` and another `playing` to the end of `main`:

```console
$ cargo run --release
Luiza
!�b�
```

That second line is whatever was in the memory of a `String` that was already freed. It changes every time you run it.

So which code is wrong here? The `unsafe` block is where things go bad, but it's the same block that was correct before. The mistake is in `remove_last`, which is safe code. That's why checking only the `unsafe` blocks isn't enough: **you have to check everything that can change what they depend on**.

The good news is that there's a limit to that. Private fields can only be changed by code in the same module[^children], so that's all you need to read. If `now` were `pub`, you'd have to check the whole program, and every program that uses your library. The keyword marks a block, but the real boundary is the module.

The fix is to keep the invariant true:

```rust,ignore
pub fn remove_last(&mut self) {
    if self.songs.len() > 1 {
        self.songs.pop();
        self.now = self.now.min(self.songs.len() - 1);
    }
}
```

> It doesn't even have to be a function. `#[derive(Default)]` on this struct would give you a playlist with no songs and `now` at 0, and that breaks it too.

## Two Kinds of Invariants

What `remove_last` did was wrong, but notice that nothing bad happened at that moment. The trouble only came with the next call to `playing`. If we had fixed `now` before that, everything would've been fine. There's another kind of rule that doesn't give you that time:

```rust
use std::mem::transmute;

fn show(byte: u8) {
    let b: bool = unsafe { transmute(byte) };
    println!("{:?}", Some(b));
}

fn main() {
    let byte = std::env::args().nth(1);
    show(byte.unwrap().parse().unwrap());
}
```

`transmute` takes the bits of a value and calls them something else. It doesn't check if that makes any sense:

```console
$ cargo run --release -- 1
Some(true)
$ cargo run --release -- 2
None
```

We printed a `Some`, and it came out as `None`.

<div class="scene" data-scene="valid">

```text
 the byte         0       1       2       3 to 255
 u8               0       1       2       the number
 bool             false   true    never   never
 Option<bool>     false   true    None    never
```

</div>

These two have names:

* A **validity invariant** is what the compiler assumes about every value of a type: a `bool` is 0 or 1, a reference isn't null, an `enum` is one of its variants. It has to be true at every moment, also inside `unsafe` blocks, and also if you never look at the value. Breaking it is undefined behavior right away.
* A **safety invariant** is what the code around a type assumes: `now` is the position of a song, the `len` of a `Vec` isn't bigger than its `cap`, a `str` is UTF-8. The compiler doesn't know about it. You can break it for a moment, as long as it's true again before anybody else gets to use the value.

| | Validity | Safety |
|---|---|---|
| Who relies on it | the compiler | the functions of the type |
| Who came up with it | the language | whoever wrote the type |
| When it has to be true | always | whenever other code can use the value |
| Example | a `bool` is 0 or 1 | a `str` is UTF-8 |

### Panics count as "other code"

"True again before anybody else gets to use it" has a catch. In the Borrowing chapter we saw that you can't take a value out from behind a `&mut` and leave a hole. With `unsafe` you can, so let's try to be clever:

```rust
use std::ptr;

fn change(r: &mut String, f: impl FnOnce(String) -> String) {
    unsafe {
        let old = ptr::read(r); // now there are two owners
        let new = f(old);       // f drops one of them
        ptr::write(r, new);     // and this overwrites the other
    }
}

fn main() {
    let mut s = String::from("hello");
    change(&mut s, |s| s + " world");
    println!("{s}");
    change(&mut s, |_| panic!("oops"));
}
```

```console
$ cargo run
hello world

thread 'main' (621471) panicked at src/main.rs:15:24:
oops
free(): double free detected in tcache 2
```

The first call works. In the second one, `f` panics, and a panic leaves the function on the spot: `ptr::write` never runs. On the way out Rust drops what every frame owns, and `s` in `main` still has the pointer to a buffer that was already freed.

So whenever you call code that isn't yours in the middle of an `unsafe` block, be it a closure, a `clone` or a `==`, assume that it can panic, and that everything has to be in order when it does. Here `mem::take` solves it, by leaving an empty `String` in the hole, and then there's no need for `unsafe` at all:

```rust,ignore
fn change(r: &mut String, f: impl FnOnce(String) -> String) {
    let old = std::mem::take(r);
    *r = f(old);
}
```

## Miri

If running the program doesn't tell you whether it's correct, what does? There's a tool for that, called **Miri**. It doesn't compile your program to machine code. It runs it step by step, and it keeps track of what the machine doesn't know: who made each pointer, which memory was written to, which references are still in use.

It comes with the nightly toolchain:

```console
$ rustup toolchain install nightly --component miri
```

Remember `add_twice`, the one that printed 20 and looked fine?

```console
$ cargo +nightly miri run
error: Undefined Behavior: trying to retag from <523> for SharedReadOnly permission at alloc212[0x0], but that tag does not exist in the borrow stack for this location
 --> src/main.rs:1:31
  |
1 | fn add_twice(total: &mut i64, x: &i64) {
  |                               ^ this error occurs as part of function-entry retag at alloc212[0x0..0x8]
  |
help: <523> was created by a SharedReadOnly retag at offsets [0x0..0x8]
 --> src/main.rs:9:33
  |
9 |     unsafe { add_twice(&mut *p, &*p) };
  |                                 ^^^
help: <523> was later invalidated at offsets [0x0..0x8] by a Unique function-entry retag inside this call
 --> src/main.rs:9:14
  |
9 |     unsafe { add_twice(&mut *p, &*p) };
  |              ^^^^^^^^^^^^^^^^^^^^^^^
```

It takes some practice to read, but it's all there: `&*p` made a shared reference, passing the `&mut` along with it invalidated that reference, and then we used it anyway. It catches the pointer with the wrong permission too:

```console
$ cargo +nightly miri run
error: Undefined Behavior: memory access failed: attempting to access 4 bytes, but got alloc214-0x10 which points to before the beginning of the allocation
  --> src/main.rs:11:9
   |
11 |         *p = 99;
   |         ^^^^^^^ Undefined Behavior occurred here
   |
help: alloc214 was allocated here:
  --> src/main.rs:2:9
   |
 2 |     let mut a = 1;
   |         ^^^^^
```

Look at how it describes the pointer. It doesn't say "`b`". It says "16 bytes before `a`", because that's where this pointer came from.

Some things to know about it:

* It only sees what runs. If your tests never remove the song that's playing, Miri has nothing to complain about. Run your tests with it: `cargo +nightly miri test`.
* It's much slower than running the program, and it can't call most C libraries.
* The exact rules for references aren't final. The first error mentions a "borrow stack" because Miri uses a model called **Stacked Borrows** by default. A newer one, **Tree Borrows**, accepts more programs, and you can try it with `MIRIFLAGS=-Zmiri-tree-borrows`. Both reject `add_twice`.

## Is It Bad to Use It?

No. The standard library is full of it, and so is everything that talks to the operating system. Safe Rust is built on top of it: at the bottom there's always somebody who checked something by hand.

What makes it worth it is that you know where to look. In C, a corrupted pointer can come from any line of the program. In Rust it comes from an `unsafe` block or from the module around it (or, very rarely, from a bug in the compiler). So when you need it:

* Check first if there's a safe way that's fast enough. Usually there is.
* Keep it in a small module, with private fields, and write down what has to be true.
* Don't let the condition leak out. If you can't make the function safe for every input, make it an `unsafe fn` and say why.
* Run the tests under Miri.

## Summary

* **`unsafe` means "I checked this".** The compiler can't prove everything, and that's how you take responsibility for the part it can't.
* **It doesn't turn anything off.** It adds five operations, and the borrow checker, the types and the private fields keep working. The rules are the same inside the block, only who checks them changes.
* **The keyword works in pairs.** `unsafe fn` and `unsafe trait` set a condition, `unsafe {}` and `unsafe impl` say that it's met.
* **Undefined behavior is a broken contract.** The optimizer trusts what you promised, so the damage can show up on another line, even an earlier one.
* **"It worked" proves nothing.** The same code printed 20 in debug and 15 in release.
* **A reference made from a raw pointer is still a reference.** `&mut` means exclusive, no matter where it came from.
* **A pointer is an address plus a permission.** Having the right number isn't enough to use it.
* **The boundary is the module, not the block.** Safe code next to an `unsafe` block can break what it depends on. Private fields are what keeps everybody else out.
* **Validity has to hold always, safety has to hold whenever others can look.** And a panic can make them look sooner than you expected.
* **Use Miri.** It finds the bugs that running the program doesn't show, as long as your tests go through them.

## Further reading

* [The Rustonomicon](https://doc.rust-lang.org/nomicon/), the official book about `unsafe`. Start with [Working with Unsafe](https://doc.rust-lang.org/nomicon/working-with-unsafe.html).
* [Behavior considered undefined](https://doc.rust-lang.org/reference/behavior-considered-undefined.html), in the Rust Reference.
* [The docs of `std::ptr`](https://doc.rust-lang.org/std/ptr/index.html#provenance), for what makes a pointer valid and how provenance works.
* [Two Kinds of Invariants](https://www.ralfj.de/blog/2018/08/22/two-kinds-of-invariants.html) and [The Scope of Unsafe](https://www.ralfj.de/blog/2016/01/09/the-scope-of-unsafe.html), by Ralf Jung.
* [Tree Borrows](https://plf.inf.ethz.ch/research/pldi25-tree-borrows.html), the paper behind the newer model for references.

[^children]: And in modules inside of it. A child module can see the private fields of its parent.
