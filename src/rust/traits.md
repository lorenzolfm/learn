# Traits

Let's write some software for a café. Everything on the menu has a price, but how you get to it depends on what you're selling. A coffee has a fixed price, cheese is sold by weight, at 3 cents a gram, and water is free:

```rust,ignore
trait Price {
    fn price(&self) -> u64;
}

struct Coffee { cents: u64 }
struct Cheese { grams: u64 }
struct Water;

impl Price for Coffee {
    fn price(&self) -> u64 { self.cents }
}
impl Price for Cheese {
    fn price(&self) -> u64 { self.grams * 3 }
}
impl Price for Water {
    fn price(&self) -> u64 { 0 }
}
```

A **trait** is a list of things that a type can do, and with it we can write a function that works for anything that has a price, including things that aren't on the menu yet. That's convenient for us, but the CPU has no idea of what "anything" is. Machine code is full of sizes, offsets and addresses, and all of them depend on the type.

So at some point somebody has to find out which type we're talking about. It can be the compiler, before the program runs, or the program itself, while it runs. The first half of this page is about those two options. The second half is about who's allowed to write `impl Price for Coffee`, and why Rust is so strict about it.

## One Function, Many Copies

Here's the function, for when you want two of something:

<div class="scene" data-scene="trait-copies">

```rust
fn two_of<T: Price>(item: &T) -> u64 {
    item.price() * 2
}

fn main() {
    two_of(&Coffee { cents: 450 });
    two_of(&Cheese { grams: 200 });
    two_of(&Water);
}
```

The compiler writes three functions, one per type:

```text
two_of::<Coffee>            two_of::<Cheese>               two_of::<Water>

mov  rax, [rdi]             mov  rax, [rdi]                xor  eax, eax
add  rax, rax               add  rax, rax                  ret
ret                         lea  rax, [rax + 2*rax]
                            ret

7 bytes                     11 bytes                       3 bytes
```

</div>

The compiler does the most straightforward thing you can think of: it writes the function again for every type that you use it with. That's called **monomorphization**, which is a fancy way of saying "making it have a single shape". You can see the copies in the binary:

```console
$ rustc --edition 2024 main.rs
$ nm -C main | grep two_of
0000000000014fd0 t main::two_of::<main::Water>
0000000000015000 t main::two_of::<main::Cheese>
0000000000015030 t main::two_of::<main::Coffee>
```

There are three functions and none of them is called just `two_of`. The generic one only exists in the source code.

### What it buys

Inside a copy there's nothing left to find out. The compiler knows the type, so it knows exactly which `price` is going to be called. That's **static dispatch**: the decision is made at compile time.

It's better than just knowing which function to call, because the compiler can skip the call. It pastes the body of `price` into `two_of`, which is called **inlining**, and then it optimizes the result as if you had written it by hand. The instructions in the drawing are what comes out with optimizations on[^inline]. None of the copies calls `price`. And for `Water` the compiler figured out the answer by itself.

### What it costs

Every copy has to be compiled and has to be stored somewhere. To get an idea of how much that is, take a function that receives a list of items, sorts their prices and formats a receipt, and use it with 100 different types. The second column is the same program with the other option, the one in the next section, that doesn't make copies:

|                                | generic      | `dyn`     |
|--------------------------------|--------------|-----------|
| Copies of the function         | 100          | 1         |
| Machine code of those copies   | 48,922 bytes | 499 bytes |
| Compile time of the program    | 0.60 s       | 0.17 s    |

Nobody has 100 types of coffee, so that's a bit of a stretch. But it adds up, because it goes for every generic function you use, and that includes the ones that aren't yours: `Vec::push` usually gets compiled as part of **your** crate, with your types.

If a big generic function is a problem, you can make the generic part of it small:

```rust,ignore
fn receipt<T: Price>(items: &[T]) -> String {
    let prices: Vec<u64> = items.iter().map(|item| item.price()).collect();
    print_prices(prices)
}

fn print_prices(mut prices: Vec<u64>) -> String {
    // the long part goes here. It isn't generic, so there's only one
    prices.sort();
    format!("{prices:?}")
}
```

The standard library does this too. [`fs::read`](https://doc.rust-lang.org/std/fs/fn.read.html) accepts anything that can be used as a path, but all the generic part does is turn it into a `&Path` and call a function that isn't generic.

## One Function, Any Type

The other option is to have a single function and let it find out what the item is while the program runs:

```rust,ignore
fn two_of(item: &dyn Price) -> u64 {
    item.price() * 2
}
```

`dyn Price` means "some type that implements `Price`, and I don't know which". It's called a **trait object**. There are no copies this time, `nm` finds a single `two_of`. But that function gets a coffee now and a cheese later, and all it has is a reference. How does it know which `price` to call?

The reference carries the answer with it:

```rust
fn main() {
    println!("&Coffee takes {} bytes", size_of::<&Coffee>());
    println!("&dyn Price takes {} bytes", size_of::<&dyn Price>());
}
```

```console
$ cargo run
&Coffee takes 8 bytes
&dyn Price takes 16 bytes
```

The second half of those 16 bytes is the address of a **vtable** (virtual method table):

<div class="scene" data-scene="trait-call">

```rust
fn two_of(item: &dyn Price) -> u64 {
    item.price() * 2
}

fn main() {
    let coffee = Coffee { cents: 450 };
    let cheese = Cheese { grams: 200 };
    two_of(&coffee);
    two_of(&cheese);
}
```

```text
   stack                      static data                machine code
 +------------------+
 | coffee.cents 450 | <--+
 | cheese.grams 200 |    |     vtable of Coffee
 +------------------+    |    +---------------+
 | item.data  ------+----+    | drop:  none   |
 | item.vtable -----+-------> | size:  8      |
 +------------------+         | align: 8      |       Coffee::price
                              | price  -------+----> +----------------+
                              +---------------+      | mov rax, [rdi] |
                                                     | ret            |
                                                     +----------------+
```

</div>

That's **dynamic dispatch**: the program looks up the function every time it needs to call it. In machine code it's a single instruction:

```text
two_of:
    push rax
    call qword ptr [rsi + 24]    call the address in the fourth slot of the vtable
    add  rax, rax                double it
    pop  rcx
    ret
```

* `rsi` is the second half of the reference, the address of the vtable. Each slot takes 8 bytes, so `price` is 24 bytes from the start.
* `rdi` is the first half, the address of the value. It doesn't show up here because it's already in the right place: the first argument of `two_of` becomes the `self` of `price`.

We can also peek at the table from Rust. We take the reference apart and read four numbers from its second address:

```rust
fn main() {
    let coffee = Coffee { cents: 450 };
    let item: &dyn Price = &coffee;

    let [data, vtable]: [*const usize; 2] = unsafe { std::mem::transmute(item) };
    let slots = unsafe { std::slice::from_raw_parts(vtable, 4) };

    println!("coffee is at {:p}, data is {data:p}", &coffee);
    println!("drop {}, size {}, align {}", slots[0], slots[1], slots[2]);
    println!("slot 3 is {:#x}", slots[3]);
    println!("price is at {:p}", Coffee::price as fn(&Coffee) -> u64);
}
```

```console
$ cargo run
coffee is at 0x7ffe4058dff8, data is 0x7ffe4058dff8
drop 0, size 8, align 8
slot 3 is 0x58c8b727ab24
price is at 0x58c8b727ab24
```

Please don't do this in real code. The order of the slots isn't documented anywhere and the compiler is free to change it.

> The vtable's address lives in the reference, not in the value. C++ compilers do it the other way around: an object of a class with virtual methods carries the pointer inside it. In Rust a `Coffee` takes 8 bytes whether or not you ever use it as a `dyn Price`, and you can even implement a trait of yours for a `u64`.

### Which One?

A call through a vtable isn't that slow by itself. What you lose is the inlining. The compiler doesn't know what's behind the address, so it can't paste it in, and it can't optimize what it can't see.

Let's add up the prices of a thousand coffees with each of them. On the machine where this was measured, generics took 0.08 ns per coffee, and `dyn` 1.14 ns. The call costs about a nanosecond, but look at the first number: that's less than a CPU cycle. Once `price` was inlined the compiler saw that it was just adding numbers that sit next to each other, and used instructions that add several of them at a time. That's about the worst case for `dyn`, since the function does almost nothing. If `price` had to query a database, you'd never notice the difference.

And `dyn` can do something that generics can't: mix types.

```rust
fn main() {
    let bill: Vec<Box<dyn Price>> = vec![
        Box::new(Coffee { cents: 450 }),
        Box::new(Cheese { grams: 200 }),
    ];
    let total: u64 = bill.iter().map(|item| item.price()).sum();
    println!("{total}"); // 1050
}
```

The elements of a `Vec` must all have the same type, and the same size. A coffee and a cheese don't have the same type, but two `Box<dyn Price>` do: an address and a vtable, 16 bytes each.

|                   | Generics (`T: Price`) | `dyn Price` |
|-------------------|-----------------------|-------------|
| Who picks the function | the compiler     | the program, on every call |
| Functions in the binary | one per type    | one, plus a vtable per type |
| Can it be inlined? | yes                  | usually not |
| Different types in one list | no          | yes |

Generics are a good place to start. Go for `dyn` when you need to mix types, when you only know the type at runtime, or when the copies cost more than the calls.

### What Fits in a Vtable

Not every trait can be used with `dyn`. The vtable has one slot per method, with one address in it, and the compiler has to be able to fill it before the program runs. Let's add three methods to `Price` and see what happens:

<div class="scene" data-scene="trait-slots">

```rust,ignore
trait Price {
    fn price(&self) -> u64;
    fn costs_more(&self, other: &Self) -> bool;
    fn price_in<C: From<u64>>(&self) -> C;
    fn free() -> Self;
}
```

* `price` is fine: one function per type, one slot.
* `costs_more` needs two items of the same type, and behind a `dyn` nobody knows if they are.
* `price_in` is a different function for every `C`, and one slot can't hold them all.
* `free` doesn't take an item, so there's no vtable to look in.

</div>

A trait that can be used with `dyn` is **dyn compatible**. You'll also find it as **object safe**, which is the old name for the same thing. The compiler tells you exactly what's in the way:

```text
error[E0038]: the trait `Price` is not dyn compatible
 --> src/main.rs:8:18
  |
8 | fn two_of(item: &dyn Price) -> u64 {
  |                  ^^^^^^^^^ `Price` is not dyn compatible
  |
note: for a trait to be dyn compatible it needs to allow building a vtable
      for more information, visit <https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility>
 --> src/main.rs:3:33
  |
1 | trait Price {
  |       ----- this trait is not dyn compatible...
2 |     fn price(&self) -> u64;
3 |     fn costs_more(&self, other: &Self) -> bool;
  |                                 ^^^^^ ...because method `costs_more` references the `Self` type in this parameter
4 |     fn price_in<C: From<u64>>(&self) -> C;
  |        ^^^^^^^^ ...because method `price_in` has generic type parameters
5 |     fn free() -> Self;
  |        ^^^^ ...because associated function `free` has no `self` parameter
```

You don't have to give up on those methods. With `where Self: Sized` you're saying that the method only exists when the type is known, and a `dyn Price` is never `Sized`, since a coffee and a sandwich don't take the same space. The compiler leaves the method out of the vtable, and the trait works with `dyn` again:

```rust
trait Price {
    fn price(&self) -> u64;

    fn costs_more(&self, other: &Self) -> bool
    where
        Self: Sized,
    {
        self.price() > other.price()
    }
}

fn main() {
    let small = Coffee { cents: 300 };
    let large = Coffee { cents: 450 };
    println!("{}", large.costs_more(&small)); // both are coffees: true

    let item: &dyn Price = &large;
    println!("{}", item.price());             // it's in the vtable: 450
}
```

`Iterator` does this. Methods like `map` are generic, so they can't be in a vtable, but they're all marked with `where Self: Sized`. That's why `Box<dyn Iterator<Item = u64>>` exists.

These are the rules for a trait to be dyn compatible:

* Its methods can't have type parameters. Lifetime parameters are fine, since they don't generate different code.
* They can't mention `Self`, other than in the receiver.
* The receiver must be `&self`, `&mut self`, or `self` inside a `Box`, `Rc`, `Arc` or `Pin`. A function without one can't be called through a vtable.
* They can't be `async` or return an `impl Trait`. Each type would return something different, with a different size.
* The trait can't have associated constants, or associated types with generics.
* It can't require `Self: Sized`, and the traits it depends on must follow the same rules.

A method marked with `where Self: Sized` is exempt from the ones about methods. A method that takes plain `self` counts as marked, so it doesn't get in the way, but you can't call it on a `dyn` either.

## One Impl per Type

Everything so far depends on something that we took for granted: when the compiler sees a `Coffee` and needs `price`, it finds exactly one function. What if there were two?

Rust doesn't allow it. For each trait and type there's **at most one impl in the whole program**. This is called **coherence**. If you write two in the same crate, the compiler sees both and complains. The problem is when they're in different crates, because those are compiled separately and don't know about each other.

It's worth looking at what could go wrong, because it's worse than not knowing which one to call:

<div class="scene" data-scene="trait-clash">

One crate orders the items by name and another one orders them by price:

```text
sorted by name:      cake 900   coffee 400   juice 500   tea 300   water 100

looking for 300:                             300 < 500: go left
                                300 < 400: go left
                     300 < 900: go left
                     nothing left: "not in the list"
```

</div>

Since Rust won't let us write the two impls, we can simulate them by passing the comparison by hand. The first closure is the order of `by_name` and the second one is the order of `by_price`:

```rust
struct Item {
    name: &'static str,
    cents: u64,
}

fn main() {
    let mut menu = vec![
        Item { name: "tea", cents: 300 },
        Item { name: "cake", cents: 900 },
        Item { name: "juice", cents: 500 },
        Item { name: "coffee", cents: 400 },
        Item { name: "water", cents: 100 },
    ];

    menu.sort_by(|a, b| a.name.cmp(b.name));
    let found = menu.binary_search_by(|item| item.cents.cmp(&300));

    println!("{found:?}");
}
```

```console
$ cargo run
Err(0)
```

`Err` means that it's not in the list. Here you can see the two orders side by side, so it's easy to spot. With two impls of `Ord`, one in each crate, it would be a `menu.sort()` in one and a `menu.binary_search(&tea)` in the other, and the code would look perfectly fine.

Coherence is what lets `BTreeMap`, `HashMap` and everything else that depends on a trait trust that the answers don't change depending on who's asking.

### The Orphan Rule

To guarantee that, Rust has to stop two crates from writing the same impl without ever looking at both of them together. It does that with the **orphan rule**: you can only implement a trait for a type if the trait or at least one of the types in the impl is **defined in your crate**.

<div class="scene" data-scene="trait-orphan">

|                        | for your type | for a type from another crate |
|------------------------|---------------|-------------------------------|
| your trait             | `impl Price for Coffee` is ok | `impl Price for Vec<u8>` is ok |
| a trait from another crate | `impl Display for Coffee` is ok | `impl Display for Vec<u8>` is an error |

</div>

If the trait is yours, anybody else who wants to implement it depends on your crate, so when they're compiled the compiler can see your impls too. The same goes for the type. The only case where nobody would see the conflict is when neither is yours, and that's the one that Rust refuses:

```text
error[E0117]: only traits defined in the current crate can be implemented for types defined outside of the crate
 --> src/main.rs:3:1
  |
3 | impl fmt::Display for Vec<u8> {
  | ^^^^^^^^^^^^^^^^^^^^^^-------
  |                       |
  |                       `Vec` is not defined in the current crate
  |
  = note: impl doesn't have any local type before any uncovered type parameters
  = note: for more information see https://doc.rust-lang.org/reference/items/implementations.html#orphan-rules
  = note: define and implement a trait or new type instead
```

There's another reason for it. If the standard library decided to implement `Display` for `Vec<u8>` tomorrow, no program would break, because nobody could've written that impl before. The rule keeps that door open for every library.

"At least one of the types" includes the parameters of the trait. `impl From<Coffee> for u64` is fine, for example. Neither `From` nor `u64` is yours, but `Coffee` is, and nobody else is going to write that one[^order].

### The Way Out

When you hit the orphan rule, you wrap the type in one of your own. That's the **newtype** pattern:

```rust
use std::fmt;

struct Hex(Vec<u8>);

impl fmt::Display for Hex {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for byte in &self.0 {
            write!(f, "{byte:02x}")?;
        }
        Ok(())
    }
}

fn main() {
    println!("{}", Hex(vec![0xca, 0xfe]));
    println!("Vec<u8>: {} bytes, Hex: {} bytes", size_of::<Vec<u8>>(), size_of::<Hex>());
}
```

```console
$ cargo run
cafe
Vec<u8>: 24 bytes, Hex: 24 bytes
```

The wrapper costs nothing at runtime. The annoying part is that a `Hex` doesn't have the methods of a `Vec`, so you have to reach for `.0` or write the ones you need. On the other hand, now it's clear what those bytes are. If somebody else wants to print them in base 64, they can have their own type, and both can live in the same program.

### Blanket Impls

An impl doesn't have to be for one type. It can be for **every type that has some other trait**:

```rust
trait Label {
    fn label(&self) -> String;
}

impl<T: std::fmt::Display> Label for T {
    fn label(&self) -> String {
        format!("[{self}]")
    }
}

fn main() {
    println!("{} {}", 42.label(), "tea".label()); // [42] [tea]
}
```

That's a **blanket impl**. It's how `to_string` works: the standard library implements `ToString` for everything that's `Display`.

The catch is that it takes all those types at once, and coherence still applies. Try to give one of them a special label:

```rust,ignore
impl Label for Vec<u8> {
    fn label(&self) -> String {
        String::from("some bytes")
    }
}
```

```text
error[E0119]: conflicting implementations of trait `Label` for type `Vec<u8>`
  --> src/main.rs:11:1
   |
 5 | impl<T: std::fmt::Display> Label for T {
   | -------------------------------------- first implementation here
...
11 | impl Label for Vec<u8> {
   | ^^^^^^^^^^^^^^^^^^^^^^ conflicting implementation for `Vec<u8>`
   |
   = note: upstream crates may add a new impl of trait `std::fmt::Display` for type `std::vec::Vec<u8>` in future versions
```

`Vec<u8>` isn't even `Display`! But as we've just seen, the standard library has the right to change that, and on that day there would be two impls. So the compiler already counts it as a conflict. It works for a `Coffee`, because that one is ours and the compiler can see that it isn't `Display`.

It also means that adding a blanket impl to a trait that other people already use is a breaking change. You could be stepping on impls that they've written.

## Parameter or Associated Type?

A trait can leave a type open in two ways. `From<T>` has a **parameter**. `Iterator` has an **associated type**, `Item`. They look interchangeable, but what we've just seen tells them apart. A trait with a parameter is a different trait for each `T`, so a type can have many impls of it:

```rust,ignore
struct Cents(u64);

impl From<u64> for Cents {
    fn from(n: u64) -> Cents { Cents(n) }
}
impl From<Coffee> for Cents {
    fn from(c: Coffee) -> Cents { Cents(c.cents) }
}
```

An associated type isn't part of the trait's name. It's something that the impl fills in, so there's one impl and one answer. If you try to make something iterate over numbers and over strings, you get a conflict:

```rust,ignore
struct Countdown(u64);

impl Iterator for Countdown {
    type Item = u64;
    fn next(&mut self) -> Option<u64> { None }
}
impl Iterator for Countdown {
    type Item = String; // error[E0119]: conflicting implementations of trait `Iterator`
    fn next(&mut self) -> Option<String> { None }
}
```

That sounds like a limitation, but it's what makes iterators pleasant to use. Once the compiler knows that it has a `Countdown`, it knows what comes out of `next`. If `Item` was a parameter there could be many answers, and you'd have to spell out which one you want every time.

So the question to ask is **who gets to choose**:

* If it makes sense to have the same trait several times for one type, use a parameter. A `Cents` can come from many things.
* If the type can only have one answer, use an associated type. It saves everybody from writing it down.

## Asking for More

`T: Price` is the simplest **bound**. With `where` you can put a condition on pretty much any type, not only on the parameters themselves:

```rust,ignore
fn show_all<C>(items: C)
where
    C: IntoIterator,
    C::Item: std::fmt::Debug, // a condition on what comes out of C
{
    for item in items {
        println!("{item:?}");
    }
}
```

### `for<'a>`

Once in a while you'll run into a strange one, with a `for` in it. Suppose we want to do something with each line of a text, and the caller tells us what:

```rust
fn each_line<F>(text: &str, pick: F)
where
    F: for<'a> Fn(&'a str) -> &'a str,
{
    for line in text.lines() {
        let loud = line.to_uppercase(); // dropped at the end of every turn
        println!("{}", pick(&loud));
    }
}

fn main() {
    each_line("tea 300\ncake 900", |line| line.split(' ').next().unwrap());
}
```

```console
$ cargo run
TEA
CAKE
```

`loud` is born and dies inside the loop. If `each_line` had a normal lifetime parameter, `fn each_line<'a, F: Fn(&'a str) -> &'a str>`, then the **caller** would choose `'a`, and whatever they choose is longer than one turn of our loop. What we need is a function that works with any lifetime, including ones that the caller can't name. `for<'a>` reads as "for every lifetime `'a`", and it's called a **higher-ranked trait bound**.

You rarely have to write it. `Fn(&str) -> &str` means exactly the same thing, the compiler puts the `for<'a>` there for you.

### Traits Without Methods

Some traits have nothing in them. They're a promise about the type, and they're called **marker traits**. You've already met one in the [Ownership](ownership.md#copy-and-clone) chapter: `Copy` has no methods, it just tells the compiler that copying the bits is enough. `Sized` is another one, and the compiler puts it in every type parameter: `<T>` really means `<T: Sized>`. If you want to accept a `str` or a `dyn Price` behind your `&T`, you have to opt out with `T: ?Sized`.

A few of the markers are also **auto traits**: `Send`, `Sync`, `Unpin` and a couple more. You rarely implement them yourself: a type gets them automatically if all of its fields have them. That's convenient, but it also means that a private field can take one away from your type:

```rust,ignore
struct Tab {
    items: std::rc::Rc<Vec<u64>>, // an Rc isn't Send, so a Tab isn't either
}
```

`Send` and `Sync` are about threads, and they're a story for another page.

## impl Trait

You can write `impl Price` in two places, and it means something different in each.

As an **argument** it's just a shorter way of writing a generic. `fn two_of(item: &impl Price)` gets one copy per type, just like `fn two_of<T: Price>(item: &T)`. The only difference is that `T` has no name, so nobody can write `two_of::<Coffee>`.

As a **return type** it's the function that chooses:

```rust,ignore
fn over(prices: &[u64], limit: u64) -> impl Iterator<Item = u64> {
    prices.iter().copied().filter(move |p| *p > limit)
}
```

What this returns is a `Filter` around a `Copied` around an iterator, with a closure inside. You couldn't write that type down even if you wanted to, since closures don't have a name. `impl Iterator` means "there's one specific type here, it's an iterator, and that's all I'm telling you". In type theory that's called an **existential type**: you know that it exists, but not which one it is.

|                          | Who chooses the type | Does the caller know it? |
|--------------------------|----------------------|--------------------------|
| `fn f<T: Price>(x: T)`   | the caller           | yes |
| `fn f(x: impl Price)`    | the caller           | yes |
| `fn f() -> impl Price`   | the function         | no, only that it has a price |
| `fn f() -> Box<dyn Price>` | the function, on every call | no |

The compiler does know the type, so the dispatch is still static and nothing goes to the heap. But it has to be **one** type:

```rust,ignore
fn breakfast(hungry: bool) -> impl Price {
    if hungry {
        Cheese { grams: 200 }
    } else {
        Coffee { cents: 450 } // error[E0308]: `if` and `else` have incompatible types
    }
}
```

If you need to return one or the other, that's a decision made at runtime, so it's a job for `Box<dyn Price>`.

### What It Holds On To

There's one more thing that an `impl Trait` hides: whether it's still borrowing something. The function below only needs the length of the list, and the closure it returns has a copy of it. It should be fine to change the list afterwards:

```rust
fn count(prices: &[u64]) -> impl Fn() -> usize {
    let n = prices.len();
    move || n
}

fn main() {
    let mut prices = vec![450, 600];
    let n = count(&prices);
    prices.push(0);
    println!("{}", n());
}
```

```text
error[E0502]: cannot borrow `prices` as mutable because it is also borrowed as immutable
  --> src/main.rs:9:5
   |
 8 |     let n = count(&prices);
   |                   ------- immutable borrow occurs here
 9 |     prices.push(0);
   |     ^^^^^^^^^^^^^^ mutable borrow occurs here
10 |     println!("{}", n());
   |                    - immutable borrow later used here
```

The caller only sees the signature, and since the 2024 edition an `impl Trait` in a return type is assumed to use **every** lifetime and type parameter of the function. It **captures** them. Before that, lifetimes were left out unless you mentioned them, so this same program compiles in the 2021 edition, and functions like `over` needed an extra `+ '_`.

If you don't use some of the lifetimes, you can say so with `use<..>`, which lists what gets captured. Here that's nothing at all:

```rust,ignore
fn count(prices: &[u64]) -> impl Fn() -> usize + use<> {
```

With that change the program compiles and prints 2.

## Summary

* **Generics are copied for each type.** That's monomorphization. There's no generic function in the binary, only the versions that you've used.
* **Static dispatch is fast because of inlining.** The compiler knows which function it's calling, so it can paste it in and optimize the result. You pay for it with compile time and a bigger binary.
* **A `&dyn Trait` is two addresses.** One is the value and the other is the vtable of its type, which holds the address of each method. There's one function for all types, and it finds out what to call while the program runs.
* **A trait is dyn compatible if every method fits in one slot of the vtable.** Generic methods, `Self` in the arguments and functions without `self` don't. `where Self: Sized` leaves them out of the table.
* **There's at most one impl for each trait and type in the whole program.** If there were two, parts of the same program could disagree about what a value means.
* **The orphan rule is how Rust guarantees that.** The trait or one of the types must be yours. When neither is, wrap the type in one of your own.
* **Use an associated type when there's only one answer**, and a parameter when the same type can have many.
* **`impl Trait` as an argument is a generic. As a return type, it's one type that the function keeps to itself.** Since the 2024 edition it's assumed to borrow from everything the function receives, unless you say otherwise with `use<..>`.

## Further reading

* [Dyn compatibility](https://doc.rust-lang.org/reference/items/traits.html#dyn-compatibility) and [the orphan rules](https://doc.rust-lang.org/reference/items/implementations.html#orphan-rules), in the Rust Reference. Both are short, and they have the exact rules.
* [Little Orphan Impls](https://smallcultfollowing.com/babysteps/blog/2015/01/14/little-orphan-impls/), by Niko Matsakis. All the versions of the orphan rule that didn't work, and why.
* [RFC 2451](https://rust-lang.github.io/rfcs/2451-re-rebalancing-coherence.html), where the current version of the rule comes from.
* [Monomorphization](https://rustc-dev-guide.rust-lang.org/backend/monomorph.html), in the Rust Compiler Development Guide. How the compiler finds out which copies it has to make.
* [RPIT lifetime capture rules](https://doc.rust-lang.org/edition-guide/rust-2024/rpit-lifetime-capture.html), in the Edition Guide. What changed in 2024, with every case.

[^inline]: The three copies are small enough that the compiler would paste them into `main` too, and then there would be nothing left to look at. To keep them, this was compiled as a library, with `#[inline(never)]` on `two_of`.

[^order]: With generics involved, the order matters too. In `impl<T> From<Coffee> for T`, the `T` comes before your type, so it isn't allowed: it would cover everybody else's types.
