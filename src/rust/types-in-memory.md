# Types in Memory

In the drawings of the previous chapters a variable was a box with a name and a value in it. That's fine for following who owns what, but memory doesn't have boxes. It has bytes, one after another, each with an address and a number from 0 to 255.

Something has to say how many of those bytes make up a value, where they're allowed to start and what they mean when you put them together. That something is the **type**. This page is about how it does that, and about what you pay for each choice.

## Bytes and Their Meaning

Take four bytes and ask what they are:

```rust
fn main() {
    let bytes = [82, 117, 115, 116];
    let n = u32::from_le_bytes(bytes);

    println!("str:  {:?}", str::from_utf8(&bytes));
    println!("u32:  {n}");
    println!("f32:  {:e}", f32::from_le_bytes(bytes));
    println!("char: {:?}", char::from_u32(n));
}
```

```console
$ cargo run
str:  Ok("Rust")
u32:  1953723730
f32:  7.715501e31
char: None
```

<div class="scene" data-scene="readings">

```text
 the bytes        82   117   115   116

 as a str         "Rust"
 as a u32         1953723730     (82 + 117 * 256 + 115 * 256² + 116 * 256³)
 as an f32        7.715501e31
 as a char        not a char
```

</div>

* The bytes are the same in all four cases, and nothing in memory says which reading is the right one. The compiler knows the type, picks the instructions that go with it, and the type itself is gone by the time the program runs.
* The first byte is the one that counts the least. That's called **little-endian**, and it's how x86-64 stores numbers. The `le` in `from_le_bytes` stands for it.
* The last line is the interesting one. A `char` is four bytes too, but it has to be a valid Unicode character, and 1953723730 is way past the last one. So a type also says **which patterns are allowed**. A `bool` is one byte and can only be 0 or 1.

That last rule is one of the promises that `unsafe` code has to keep. If you make a `bool` out of a byte that holds a 3, you get undefined behavior, even if you never look at it. Keep it in mind, because the compiler is going to do something clever with the patterns that nobody can use.

## Size and Alignment

Every type has two numbers attached to it:

* The **size** is how many bytes a value takes.
* The **alignment** says where a value can start: its address has to be a multiple of it.

You can ask for both with `size_of` and `align_of`. On x86-64:

| Type | Size | Alignment |
|---|---|---|
| `bool`, `u8` | 1 | 1 |
| `u16` | 2 | 2 |
| `u32`, `f32`, `char` | 4 | 4 |
| `u64`, `f64`, `usize`, `&T` | 8 | 8 |
| `String`, `Vec<T>` | 24 | 8 |

For numbers the two are usually the same, but they don't have to be. A `String` is three words of 8 bytes, so it takes 24 and only needs a multiple of 8. And on many 32-bit platforms a `u64` takes 8 bytes and is aligned to 4.

### Why does it exist?

Because of the hardware. The CPU doesn't fetch single bytes from memory, it works with bigger blocks. The one that matters the most nowadays is the **cache line**, which is 64 bytes on x86-64. A value that starts anywhere it wants can end up with one half in each of two lines:

<div class="scene" data-scene="straddle">

```text
        first cache line       |      second cache line
  ...  59   60   61   62   63  |  64   65   66   67   68  ...
           [------ u32 ------]                                 60: aligned, 1 line
                [--- u32 -------------]                        61: misaligned, 2 lines
                               | [------ u32 ------]           64: aligned, 1 line
```

</div>

How bad is it if you ignore the rule? It depends on who you ask:

* **A modern x86-64** doesn't care much. A normal read from a misaligned address just works, and it's hard to even measure the difference unless it crosses a cache line. There are exceptions. Some vector instructions refuse a misaligned address, and an atomic operation that crosses two lines has to lock the whole bus, which is thousands of cycles slower and slows the other cores down too.
* **Other processors** may do it slowly, raise an exception, or, on some old ones, quietly read a different address from the one you asked for.
* **Rust** doesn't allow it, whatever the hardware says. A reference has to be aligned, and creating one that isn't is undefined behavior, even if you never read through it. The optimizer trusts that, so "it works on my x86" is not a guarantee of anything.

In safe code you'll never see it, because the compiler places everything for you. You need `unsafe` to break the rule:

```rust
fn main() {
    let words = [1u32, 2];
    let p = words.as_ptr();

    let q = unsafe { p.byte_add(1) }; // one byte further: not a multiple of 4
    let r: &u32 = unsafe { &*q };
    println!("{r}");
}
```

```console
$ cargo run
thread 'main' (607938) panicked at src/main.rs:6:28:
misaligned pointer dereference: address must be a multiple of 0x4 but is 0x7ffcaef42b09
```

We got lucky: debug builds check for this. In a release build the check isn't there. If you really need to read a number from an arbitrary address, that's what `q.read_unaligned()` is for.

## Structs

Now let's put a few of these together:

```rust
use std::mem::offset_of;

struct Order {
    paid: bool,
    total: u64,
    id: u32,
    items: u16,
}

fn main() {
    println!("size {}, align {}", size_of::<Order>(), align_of::<Order>());
    println!("paid  at {}", offset_of!(Order, paid));
    println!("total at {}", offset_of!(Order, total));
    println!("id    at {}", offset_of!(Order, id));
    println!("items at {}", offset_of!(Order, items));
}
```

`offset_of!` says how many bytes there are between the start of the struct and the start of the field. The fields add up to 1 + 8 + 4 + 2 = 15 bytes. Here's what I get running it as it is, and then with a `#[repr(C)]` on top of the struct:

```text
struct Order          #[repr(C)] struct Order

size 16, align 8      size 24, align 8
paid  at 14           paid  at 0
total at 0            total at 8
id    at 8            id    at 16
items at 12           items at 20
```

Neither of them is 15, and one is 50% bigger than the other with the same fields inside:

<div class="scene" data-scene="padding">

```text
 #[repr(C)]                             24 bytes, 9 of padding
      +0    +1    +2    +3    +4    +5    +6    +7
  0 | paid |  .     .     .     .     .     .     . |
  8 | total                                         |
 16 | id                    | items     |  .     .  |

 the default, repr(Rust)                16 bytes, 1 of padding
      +0    +1    +2    +3    +4    +5    +6    +7
  0 | total                                         |
  8 | id                    | items     | paid |  . |
```

</div>

* Every field has to be aligned, so the compiler leaves bytes unused between them when it has to. Those bytes are called **padding**.
* There can be padding at the end too. The size of a type is always a multiple of its alignment, and we'll see why in a minute.
* `repr(C)` keeps the fields **in the order you wrote them**. By default Rust is free to **reorder** them, so you can declare them in the order that makes sense to read.

> What I printed for the default is what my compiler (rustc 1.100) does with this struct today. **It isn't a promise.** All that Rust guarantees is that the fields are aligned and don't overlap, and that the struct is aligned to at least as much as its most demanding field. The order can change with the next compiler version, and even two structs with the same fields can end up different. Ask with `offset_of!`, never hardcode it.

### Choosing the layout

If you need to know where the fields are, you say it with `repr`:

* **`#[repr(C)]`** follows the same rules as C: declaration order, each field at the next address that's aligned for it. Use it when someone else is going to read those bytes, like a C library.
* **`#[repr(packed)]`** removes the padding. `Order` would take 15 bytes. It's for formats where the padding isn't there and you can't change that, like the header of some file or protocol. Usually together with `C`, since by itself it doesn't fix the order.
* **`#[repr(align(64))]`** goes in the other direction and demands a bigger alignment. The classic use is a counter that a thread updates all the time: with a cache line just for itself, the threads that are using its neighbors don't have to fight for the line.

`packed` has a catch. The fields can be misaligned now, and we've just seen that a misaligned reference is not allowed:

```rust
#[repr(C, packed)]
struct Header {
    kind: u8,
    len: u32,
}

fn main() {
    let h = Header { kind: 1, len: 512 };
    let len = h.len; // copies it out: fine
    let r = &h.len;  // points at it: not fine
}
```

```text
error[E0793]: reference to field of packed struct is unaligned
  --> src/main.rs:10:13
   |
10 |     let r = &h.len;  // points at it: not fine
   |             ^^^^^^
   |
   = note: this struct is 1-byte aligned, but the type of this field may require higher alignment
   = note: creating a misaligned reference is undefined behavior (even if that reference is never dereferenced)
```

## Arrays

An array is the elements one after the other, with nothing in between. So the element `i` is at `i * size_of::<T>()`, and finding it is one multiplication and one addition. The distance between two elements is called the **stride**, and in Rust it's always the size of the type.

That's where the padding at the end of a struct comes from. If the `repr(C)` version of `Order` were 22 bytes, the second one in an array would start at byte 22 and its `total` would be misaligned. Rounding the size up to 24 makes every element aligned as long as the first one is.

A `Vec` does the same thing on the heap. Printing the address of each element of a `Vec<Order>` with the default layout shows the 16 bytes from one to the next:

```console
$ cargo run
0x5a7912554d50
0x5a7912554d60
0x5a7912554d70
```

With a single `Order`, 8 bytes of difference is nothing. With a million of them it's 24 MB instead of 16, and a cache line has room for four of them instead of less than three.

## Enums

An enum can be one of many things, so the value has to carry which one it is:

```rust,ignore
enum Event {
    Quit,
    Key(char),
    Click { x: i32, y: i32 },
}
```

The compiler stores a number, the **tag** (or discriminant), next to the data of the variant. All the variants share the same space after the tag, since only one of them can be there at a time:

<div class="scene" data-scene="variants">

```text
                               tag            payload
 Event::Quit                 | 00 00 00 00 |  ??  ??  ??  ??    ??  ??  ??  ?? |
 Event::Key('R')             | 01 00 00 00 |  52  00  00  00    ??  ??  ??  ?? |
 Event::Click { 300, 40 }    | 02 00 00 00 |  2c  01  00  00    28  00  00  00 |
```

The numbers are in hexadecimal, the way a debugger shows them. Every `Event` takes 12 bytes. With a `Paste([u8; 1000])` variant every `Event` takes 1004, and with a `Paste(Box<[u8; 1000]>)` it takes 16.

</div>

* **The biggest variant sets the size for all of them.** A variable of type `Event` has to have room for whatever you assign to it, and a `Vec<Event>` needs all its elements to have the same size.
* A tag with three possible values would fit in a single byte. It takes four here because the `char` and the `i32`s have to start at a multiple of 4 anyway.
* If one variant is a lot bigger than the others, put its data in a `Box`. The enum then only holds a pointer, and you pay for the big part only when it's there. Clippy has a warning for this, `large_enum_variant`.

Just like with structs, this layout is what the compiler chose, not a promise. If you need to know it, `#[repr(u8)]` or `#[repr(C)]` on the enum fix the size of the tag and where everything goes.

### Niches

Going by that logic, an `Option<T>` should always be bigger than a `T`, because it needs room for the tag. Let's check:

```rust
fn main() {
    println!("bool  {}, in an Option {}", size_of::<bool>(), size_of::<Option<bool>>());
    println!("u32   {}, in an Option {}", size_of::<u32>(), size_of::<Option<u32>>());
    println!("&u32  {}, in an Option {}", size_of::<&u32>(), size_of::<Option<&u32>>());
    println!("Box   {}, in an Option {}", size_of::<Box<u32>>(), size_of::<Option<Box<u32>>>());
    println!("String {}, in an Option {}", size_of::<String>(), size_of::<Option<String>>());
}
```

```console
$ cargo run
bool  1, in an Option 1
u32   4, in an Option 8
&u32  8, in an Option 8
Box   8, in an Option 8
String 24, in an Option 24
```

Only the `u32` got bigger. Remember the patterns that aren't allowed? Those are called **niches**, and the compiler uses them to store the tag for free:

<div class="scene" data-scene="niche">

```text
 one byte, 256 patterns

 bool                    0 false    1 true
 Option<bool>            0 false    1 true    2 None
 Option<Option<bool>>    0 false    1 true    2 Some(None)    255 None

 u8                      0 to 255, all of them taken
 Option<u8>              needs a second byte:  0 None   1 Some
```

</div>

A reference works the same way. It can never be null, so the address 0 is free, and `Option<&T>` uses it for `None`. That's the same thing a C programmer does with a pointer that may be `NULL`. The difference is that here the compiler makes you check before you use it.

A `String` has a niche as well. A capacity can never be larger than `isize::MAX`, so half of the possible values of that field are never used.

> Which pattern becomes `None` is up to the compiler, and the numbers in the drawing are just the ones I got when I printed them. But for a few types it's **guaranteed** that the `Option` costs nothing: `&T`, `&mut T`, `Box<T>`, `NonNull<T>`, function pointers and the `NonZero` integers. For all of them (when `T` has a known size), `None` is all zeros. That's why you can use an `Option<&T>` where a C function takes a nullable pointer.

If you have an id that's never 0, a `NonZeroU32` gives the compiler the same hint: `Option<NonZeroU32>` takes 4 bytes instead of 8.

## Types Without a Known Size

Up to this point we could always tell the size by looking at the type. That's not true for all of them:

* `[T]` is a **slice**: some elements in a row, but the type doesn't say how many.
* `str` is some text. Same thing: `"hi"` and `"hello"` are both a `str`.
* `dyn Shape` is a value of any type that implements `Shape`. It could be anything.

These are the **dynamically sized types**. The [Memory](../fundamentals/memory.md#other) chapter says that everything on the stack must have a size known at compile time, so you can't put one of them in a variable:

```rust
fn main() {
    let s: str = *"hello";
}
```

```text
error[E0277]: the size for values of type `str` cannot be known at compilation time
 --> src/main.rs:2:9
  |
2 |     let s: str = *"hello";
  |         ^ doesn't have a size known at compile-time
  |
  = help: the trait `Sized` is not implemented for `str`
  = note: all local variables must have a statically known size
```

### Wide pointers

What you can do is point at them, as long as the pointer carries the missing information. That's a **wide pointer**: an address and one more word.

```rust
fn main() {
    let v = vec![10, 20, 30, 40, 50];
    let one: &i32 = &v[1];
    let some: &[i32] = &v[1..4];

    println!("one:  {} bytes, {one:p}", size_of_val(&one));
    println!("some: {} bytes, {some:p}", size_of_val(&some));
}
```

```console
$ cargo run
one:  8 bytes, 0x57e5e7c8fd54
some: 16 bytes, Pointer { addr: 0x57e5e7c8fd54, metadata: 3 }
```

Both hold the same address, and `some` also knows that there are 3 elements. For `&str` the extra word is the length in bytes. For `&dyn Trait` it's something else:

<div class="scene" data-scene="wideptr">

```text
 &i32                 | address |            ---> 4 bytes, always

 &[i32]               | address | length |   ---> length * 4 bytes

 Box<dyn Shape>       | address | vtable |   ---> a Circle, or a Rect, or...
                                     |
                                     v
                          vtable of Circle as Shape (static data)
                          size    8
                          align   8
                          drop    nothing to do
                          area    ---> Circle::area (machine code)
```

</div>

The **vtable** is a table that the compiler builds for each pair of type and trait that you use this way. It has what the program needs to know about a value after the type has been forgotten:

* The **size and alignment**. `Box` needs them to give the memory back to the allocator.
* How to **drop** the value. For a `Circle` that's nothing. For a type with a `String` inside it's freeing the buffer.
* The address of **each method** of the trait.

> You can count on those things being there, but not on where they are in the table. The layout of a vtable isn't documented, and it may change between compiler versions.

Here it is with two different types behind the same kind of pointer:

```rust
trait Shape {
    fn area(&self) -> f64;
}

struct Circle { r: f64 }
struct Rect { w: f64, h: f64 }

impl Shape for Circle {
    fn area(&self) -> f64 { std::f64::consts::PI * self.r * self.r }
}

impl Shape for Rect {
    fn area(&self) -> f64 { self.w * self.h }
}

fn main() {
    let shapes: [Box<dyn Shape>; 2] = [
        Box::new(Circle { r: 1.0 }),
        Box::new(Rect { w: 3.0, h: 2.0 }),
    ];
    for s in &shapes {
        println!("pointer {}, value {}, area {:.2}", size_of_val(s), size_of_val(&**s), s.area());
    }
}
```

```console
$ cargo run
pointer 16, value 8, area 3.14
pointer 16, value 16, area 6.00
```

A `Circle` and a `Rect` don't have the same size, so they can't share an array. Their pointers do. The type `dyn Shape` doesn't say how big the value is, so `size_of_val` gets it from the vtable.

### Sized

The types with a size known at compile time implement a trait called `Sized`. You don't write it anywhere, the compiler does it for you. It also adds it to every generic: `fn show<T>(x: &T)` really means `fn show<T: Sized>(x: &T)`, so you can't call it with a `T` that is a `str`. If your function only ever uses the value through a pointer, you can lift the restriction with `?Sized`:

```rust
use std::fmt::Debug;

fn show<T: Debug + ?Sized>(x: &T) {
    println!("{x:?}");
}

fn main() {
    show("hello"); // T is str
}
```

## Types That Take No Space

In the other extreme there are types with a size of zero. They have only one possible value, so there's nothing to store:

```rust
struct Marker;

fn main() {
    println!("() {}, Marker {}, [u64; 0] {}", size_of::<()>(), size_of::<Marker>(), size_of::<[u64; 0]>());

    let mut v = Vec::new();
    for _ in 0..1_000_000 {
        v.push(());
    }
    println!("{} elements, {} bytes", v.len(), v.len() * size_of::<()>());
}
```

```console
$ cargo run
() 0, Marker 0, [u64; 0] 0
1000000 elements, 0 bytes
```

That `Vec` never calls the allocator. It's a very complicated way of counting to a million.

It sounds useless, but it means that generic code doesn't need a special case for "nothing". The standard library's `HashSet<T>` is a `HashMap<T, ()>`: the values take no space, so there's no reason to write a second hash table. And you can use a type like `Marker` to tell the compiler something about your program, knowing that it leaves nothing behind at runtime.

## Summary

* **Memory only has bytes, the type gives them a meaning.** It says how many there are, where they can start and which patterns are allowed.
* **Alignment is where a value can start.** It exists because of the hardware. A modern x86-64 is forgiving about it and others aren't, but in Rust a misaligned reference is undefined behavior everywhere.
* **Structs have padding.** By default Rust reorders the fields and usually needs less of it. `repr(C)` keeps your order, `packed` removes the padding and `align` asks for more.
* **The default layout is not a promise.** If the position of the bytes matters to someone else, say it with a `repr`.
* **An array has no gaps between elements.** That's why the size of a type is always a multiple of its alignment.
* **An enum is a tag plus room for its biggest variant.** One huge variant makes all of them huge, unless you put it in a `Box`.
* **Niches make `Option` free when they can.** If a type has patterns that it never uses, `None` takes one of them. For `&T` and `Box<T>` that's guaranteed.
* **A wide pointer carries what the type doesn't say.** A length for slices and `str`, a vtable for `dyn Trait`.
* **Some types take no space at all.** They only exist for the compiler.

## Further reading

* [Type layout](https://doc.rust-lang.org/reference/type-layout.html), in the Rust Reference. Everything that's guaranteed, and nothing that isn't.
* [`std::option`, Representation](https://doc.rust-lang.org/std/option/index.html#representation). The list of types for which `Option` is guaranteed to be free.
* [Exotically Sized Types](https://doc.rust-lang.org/nomicon/exotic-sizes.html), in the Rustonomicon. More about types with no size, with an unknown size and with no values at all.
* [`DynMetadata`](https://doc.rust-lang.org/std/ptr/struct.DynMetadata.html). What the standard library says that's in a vtable.
* [Unaligned Memory Accesses](https://docs.kernel.org/core-api/unaligned-memory-access.html), in the Linux kernel docs. What different processors do with a misaligned address.
* [Data alignment for speed: myth or reality?](https://lemire.me/blog/2012/05/31/data-alignment-for-speed-myth-or-reality/), by Daniel Lemire. Measurements on real x86 processors.
