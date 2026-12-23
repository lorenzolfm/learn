# Lifetimes

The [Borrowing](borrowing.md#the-rules) chapter has two rules and only explains the first one. This page is about the second: **a reference can never outlive the value it refers to**.

It sounds obvious, and most of the time it is. You write normal code, the compiler checks it and you never think about it. Then one day you return a reference from a function, or put one in a struct, and the compiler starts asking for things like `'a`. To understand what it's asking for, we need to look at how it checks the rule.

## Two Lifetimes

The word gets used for two different things, and mixing them up is where a lot of the confusion comes from:

* The **lifetime of a value** is the one from the [Memory](../fundamentals/memory.md#lifetimes) chapter: the span between the moment the value comes into existence and the moment its memory is taken back.
* The **lifetime of a reference** is the part of the code where that reference **has to stay valid**, because somebody may still use it.

The first one is about how long something exists. The second one is about how long somebody needs it. When Rust people say "lifetime" they usually mean the second one, and that's what `'a` is a name for.

With both in hand the rule becomes something you can check: the lifetime of the reference has to fit inside the lifetime of the value.

<div class="scene" data-scene="outlive">

```rust
fn main() {
    let a = Box::new(1);
    let mut r = &a;
    println!("{r}");
    drop(a);
    {
        let b = Box::new(2);
        r = &b;
        println!("{r}");
    }
    println!("bye");
}
```

```console
$ cargo run
1
2
bye
```

</div>

If the last line prints `r` instead, it doesn't compile:

```text
error[E0597]: `b` does not live long enough
  --> src/main.rs:8:13
   |
 7 |         let b = Box::new(2);
   |             - binding `b` declared here
 8 |         r = &b;
   |             ^^ borrowed value does not live long enough
 9 |         println!("{r}");
10 |     }
   |     - `b` dropped here while still borrowed
11 |     println!("{r}");
   |                - borrow later used here
```

* The error says that `b` doesn't live long enough, but `b` lived exactly as long in the version that compiles. What changed is how long we need the reference.
* The lifetime of a reference isn't a scope. `r` is in scope from line 3 to the end of `main` in both versions.
* It can have **holes**. Between line 4 and line 8 nobody is going to read what's in `r`, so for the compiler nothing is borrowed there and `drop(a)` is fine.

## Following the Paths

In that example the code runs from top to bottom, so a lifetime is just a bunch of lines. Real code has branches and loops, and there "later" doesn't mean "further down the page". It means **anywhere the program can still get to from here**.

What the borrow checker does is roughly this:

1. For each reference, it finds every point of the program from which that reference may still be used. That's its lifetime.
2. A value is borrowed at every one of those points.
3. It goes through every line that moves, drops or changes a value, and checks whether the value is borrowed at that point in a way that doesn't allow it.

Take a branch and a loop:

```rust,ignore
fn branch(lucky: bool) {
    let mut n = 1;
    let r = &n;
    if lucky {
        println!("{r}");
    } else {
        n += 1; // fine: r isn't used on this side
    }
    println!("{n}"); // print r here instead and `n += 1` is an error
}
```

```rust,ignore
fn laps() {
    let mut n = 0;
    let mut r = &n;
    while n < 3 {
        println!("{r}");
        n += 1;
        r = &n; // without this line `n += 1` is an error
    }
}
```

<div class="scene" data-scene="borrow-paths">

* In `branch`, `r` may still be used from the borrow up to the `println!` on the first side of the `if`. The other side isn't part of its lifetime, so `n += 1` is fine there. If the last line prints `r`, both sides are part of it and `n += 1` is an error.
* In `laps`, the path goes from `n += 1` back up to the `while` and from there to the `println!` again. Without the new borrow, `r` may still be used at every point of the loop, and that includes the write.

</div>

The loop is the interesting one. Without the `r = &n` at the end, this is what you get:

```text
error[E0506]: cannot assign to `n` because it is borrowed
 --> src/main.rs:6:9
  |
3 |     let r = &n;
  |             -- `n` is borrowed here
4 |     while n < 3 {
5 |         println!("{r}");
  |                    - borrow later used here
6 |         n += 1;
  |         ^^^^^^ `n` is assigned to here but it was already borrowed
```

Line 5 is "later" than line 6. That's not a mistake in the message, it's the next lap.

### When the compiler is wrong

The borrow checker has to reject every program that breaks the rule. It can't also accept every program that doesn't, so there are programs that are correct and still don't compile. This is the famous one:

```rust,ignore
fn first_or_add(v: &mut Vec<String>) -> &String {
    if let Some(s) = v.first() {
        return s;
    }
    v.push(String::from("ana"));
    &v[0]
}
```

<div class="scene" data-scene="early-return">

* On the first path `s` goes back to the caller, so the borrow has to last until after the function returns.
* On the second path there's no `s`, but stable Rust applies the same borrow there too, and the `push` finds `v` still borrowed.

</div>

```text
error[E0502]: cannot borrow `*v` as mutable because it is also borrowed as immutable
 --> src/main.rs:5:5
  |
1 | fn first_or_add(v: &mut Vec<String>) -> &String {
  |                    - let's call the lifetime of this reference `'1`
2 |     if let Some(s) = v.first() {
  |                      - immutable borrow occurs here
3 |         return s;
  |                - returning this value requires that `*v` is borrowed for `'1`
4 |     }
5 |     v.push(String::from("ana"));
  |     ^^^^^^^^^^^^^^^^^^^^^^^^^^^ mutable borrow occurs here
```

When we get to the `push` there was nothing in the `Vec`, so there's no reference to anything. But `s` might be returned, which means the borrow might have to last longer than the function itself, and today's analysis doesn't keep track of which path makes that necessary. It applies to all of them.

The usual way out is to not hold a reference while you're deciding:

```rust,ignore
fn first_or_add(v: &mut Vec<String>) -> &String {
    if v.is_empty() {
        v.push(String::from("ana"));
    }
    &v[0]
}
```

> The fix has been in the works for years under the name **Polonius**. A first version of it has been on by default in nightly Rust since August 2026, and there the original function compiles as it is. As I write this, stable is at 1.100 and still rejects it.

## Naming a Lifetime

Everything so far happened inside a single function, where the compiler can see all the code. Now let's write one that returns a reference:

```rust,ignore
fn pick(name: &str, spare: &str) -> &str {
    if name.is_empty() { spare } else { name }
}
```

```text
error[E0106]: missing lifetime specifier
 --> src/main.rs:1:37
  |
1 | fn pick(name: &str, spare: &str) -> &str {
  |               ----         ----     ^ expected named lifetime parameter
  |
  = help: this function's return type contains a borrowed value, but the signature does not say whether it is borrowed from `name` or `spare`
```

The compiler could look at the body and figure it out, but it doesn't want to. It checks each function on its own, and all it knows about the others is their signature. If it used the body, changing a line inside `pick` could break code in another crate, without anything in the signature to show for it.

So the signature has to say it, and that's what a **lifetime annotation** is for:

```rust,ignore
fn pick<'a>(name: &'a str, spare: &'a str) -> &'a str {
    if name.is_empty() { spare } else { name }
}
```

You can read it as "there's some lifetime `'a`, both arguments are valid for at least that long, and so is what I return". It works in both directions:

* **Inside `pick`**, the compiler checks that we only return things that are valid for `'a`.
* **Outside**, whoever calls it has to keep both arguments alive and untouched for as long as the result is in use.

`pick` doesn't choose what `'a` is. Every call gets its own, and the compiler finds one that works or gives you an error.

<div class="scene" data-scene="lifetime-contract">

```rust
fn pick<'a>(name: &'a str, spare: &'a str) -> &'a str {
    if name.is_empty() { spare } else { name }
}

fn main() {
    let name = String::from("ana");
    let spare = String::from("guest");
    let shown = pick(&name, &spare);
    println!("{shown}");
    drop(spare); // error[E0505]: cannot move out of `spare` because it is borrowed
    println!("{shown}");
}
```

</div>

It's common to see people adding `'a`s everywhere hoping that something will live longer. It never does. **An annotation describes how references relate to each other, it doesn't keep anything alive.** `spare` dies at the `drop` no matter what you write in the signature. Lifetimes don't even exist in the compiled program: the compiler checks them and throws them away.

If a value doesn't live long enough, what you have to change is the value: create it further out, drop it later, or return a `String` instead of a reference.

### When you don't need to write them

Most functions with references don't have any annotation, because some patterns are so common that the compiler fills them in for you. That's called **lifetime elision**, and there are three rules:

1. Every reference in the arguments gets a lifetime of its own.
2. If there's only one lifetime in the arguments, the result gets it too.
3. If it's a method that takes `&self` or `&mut self`, the result gets the lifetime of `self`.

If the result still doesn't have a lifetime after that, you get the error we saw with `pick`. So these two are the same function:

```rust,ignore
fn first_word(text: &str) -> &str
fn first_word<'a>(text: &'a str) -> &'a str
```

The rules only look at the signature, so they don't know if they got it right. The third one is the one that will bite you, and we'll see it in a minute.

## References in Structs

A struct can hold a reference, and then it needs a lifetime parameter:

```rust,ignore
struct Search<'a> {
    names: &'a [String],
    prefix: &'a str,
}
```

It means that a `Search` can't outlive the things it points at. For the borrow checker, holding a `Search<'a>` is the same as holding the references inside it.

Now let's give it a method that finds the first name with that prefix, and use it in a function that makes the prefix itself:

```rust,ignore
impl<'a> Search<'a> {
    fn run(&self) -> Option<&'a String> {
        self.names.iter().find(|n| n.starts_with(self.prefix))
    }
}

fn first_with_b(names: &[String]) -> Option<&String> {
    let prefix = String::from("b");
    Search { names, prefix: &prefix }.run()
}
```

```text
error[E0515]: cannot return value referencing local variable `prefix`
  --> src/main.rs:14:5
   |
14 |     Search { names, prefix: &prefix }.run()
   |     ^^^^^^^^^^^^^^^^^^^^^^^^-------^^^^^^^^
   |     |                       |
   |     |                       `prefix` is borrowed here
   |     returns a value referencing data owned by the current function
```

That's not true, is it? What we return comes from `names`, which the caller owns. But we gave both fields the same `'a`, so as far as the compiler knows the result might come from either one. It's the same thing that happened with `pick`, except that this time nothing forces us to say it. We can give each field its own lifetime and return the one we mean:

```rust,ignore
struct Search<'n, 'p> {
    names: &'n [String],
    prefix: &'p str,
}

impl<'n, 'p> Search<'n, 'p> {
    fn run(&self) -> Option<&'n String> {
        self.names.iter().find(|n| n.starts_with(self.prefix))
    }
}
```

Now it compiles. The `'n` in the result matters: if you write `Option<&String>` the third elision rule kicks in, ties the result to `&self`, and the function is rejected again, since the `Search` is a temporary that's gone by the end of it.

Most structs are fine with a single lifetime. You need a second one when something that came out of **one** of the references has to outlive the **other** one.

## 'static

There's one lifetime with a name of its own. `'static` means **valid until the end of the program**. String literals are the example everybody knows, since they live in static data: the type of `"hello"` is `&'static str`.

It shows up in two places that look alike and mean different things:

* `&'static T` is a reference that's valid for the rest of the program.
* `T: 'static` is a requirement on a type: it **doesn't hold any reference that could expire**.

A lot of people read the second one as "this value lives forever", and it doesn't say that. A `String` isn't borrowing anything from anybody, so it satisfies `T: 'static`, even if you drop it right away:

```rust
fn keep<T: 'static>(value: T) {
    drop(value); // so much for living forever
}

fn main() {
    let name = String::from("ana");
    keep(5);
    keep("ana");
    keep(name);
}
```

What it doesn't accept is a reference to something that's going away. With `keep(&name)`:

```text
error[E0597]: `name` does not live long enough
  --> src/main.rs:7:10
   |
 6 |     let name = String::from("ana");
   |         ---- binding `name` declared here
 7 |     keep(&name);
   |     -----^^^^^-
   |     |    |
   |     |    borrowed value does not live long enough
   |     argument requires that `name` is borrowed for `'static`
 8 | }
   | - `name` dropped here while still borrowed
```

So `T: 'static` means that whoever gets the value **can** keep it for as long as they want. That's why `std::thread::spawn` asks for it: the new thread may outlive the function that started it. If you see this error there, you usually want to `move` the value into the thread. Adding `'static` to things won't help.

> A `&'static T` doesn't have to point at static data. `Box::leak` gives you one that points at the heap: since that memory is never going to be freed, it's valid until the end.

## Variance

We've been passing references with all kinds of lifetimes to functions that want a single `'a`, and it just works. The reason is that you can always use a long lifetime where a shorter one is expected. If something is valid until the end of the program, it's also valid until the end of this line. You're promising less than what you have, and nobody gets hurt.

So a `&'static str` can be used as a `&'a str`. What about a type that has a `&'static str` somewhere inside? Can you shorten that one too? The answer depends on the type, and it's called **variance**. It has a reputation for being the hardest part of lifetimes, but all of it comes from one question: **who else is still looking at this value with the old lifetime?**

Let's take two functions, one that writes through a `&mut` and one that only reads through a `&`:

```rust,ignore
fn crown<'a>(slot: &mut &'a str, name: &'a str) {
    *slot = name;
}

fn cheer<'a>(slot: &&'a str, name: &'a str) {
    println!("{slot} is out, go {name}!");
}
```

In both of them `slot` is a reference to a variable that holds another reference, and the `'a` is on the inner one.

Now suppose Rust let us shorten that `'a`:

<div class="scene" data-scene="variance">

```rust,ignore
fn main() {
    let mut winner = "nobody";
    let name = String::from("ana");
    crown(&mut winner, &name);
    drop(name);
    println!("{winner}");
}
```

`winner` has to be valid until the last line. `name` is only valid until the `drop`. If `crown` could see `winner` with the shorter lifetime it would be allowed to store `name` there, and `main` would go on believing that `winner` is good until the last line.

With `cheer(&winner, &name)` instead of `crown`, the program compiles: nothing can be stored through a `&`, so shortening is harmless.

</div>

Rust doesn't, and you get an error:

```text
error[E0505]: cannot move out of `name` because it is borrowed
  --> src/main.rs:13:10
   |
11 |     let name = String::from("ana");
   |         ---- binding `name` declared here
12 |     crown(&mut winner, &name);
   |                        ----- borrow of `name` occurs here
13 |     drop(name);
   |          ^^^^ move out of `name` occurs here
14 |     println!("{winner}");
   |                ------ borrow later used here
```

If you want to see what we've been saved from, `unsafe` can do the shortening for us. Don't do this at home:

```rust,ignore
fn main() {
    let mut winner = "nobody";
    let name = String::from("ana");
    let slot: &mut &str = unsafe { std::mem::transmute(&mut winner) }; // forget the lifetimes
    crown(slot, &name);
    drop(name);
    let _other = String::from("bia");
    println!("{winner}");
}
```

```console
$ rustc main.rs && ./main
bia
```

`ana` won, its memory was given back, `bia` got the same chunk and took the prize. It's [the same bug](../fundamentals/memory.md#its-always-the-same-bug) once again, and it's undefined behavior, so your machine may print something else.

There are three words for the possible answers:

* **Covariant**: you can shorten what's inside. That's `&T`, since nobody can store anything through it.
* **Invariant**: you can't touch it, the lifetime has to match exactly. That's `&mut T`, and everything else that lets you write to a value that somebody else is still going to read.
* **Contravariant**: it works the other way around, you can make it longer. That only happens with the arguments of functions. If I ask you for a function that takes a `&'static str` and you give me one that takes any `&str`, that's fine, because it can deal with whatever I pass to it.

| Type | The lifetime `'a` | What's inside, `T` |
|---|---|---|
| `&'a T` | covariant | covariant |
| `&'a mut T` | covariant | **invariant** |
| `Box<T>`, `Vec<T>` | | covariant |
| `Cell<T>`, `RefCell<T>`, `Mutex<T>` | | **invariant** |
| `fn(T)` | | **contravariant** |
| `fn() -> T` | | covariant |

* `&'a mut T` is only invariant in `T`. You can still shorten the outer `'a`, which is how long you hold the `&mut` itself.
* You can write to a `Vec`, and it's covariant anyway. To shorten what's inside you have to move the `Vec`, and then the old variable can't be used anymore. There's nobody left to surprise.
* `Cell` and its friends let you write through a shared reference, so they have the same problem as `&mut`.
* Your own types get their variance from their fields. If a lifetime is used in two fields that disagree, it's invariant.

You won't be thinking about this every day. It's good to remember when you have a lifetime that should obviously be short enough, the compiler disagrees, and there's a `&mut` or a `Cell` around it.

## Summary

* **A value's lifetime is how long it exists, a reference's lifetime is how long somebody needs it.** The second has to fit inside the first.
* **The lifetime of a reference is a region of code, not a scope.** It covers every point from which the reference may still be used. It follows branches and loops, and it can have holes.
* **The borrow checker sometimes rejects correct code.** Returning a borrow on one path and changing the value on the other is the classic case, and a fix is on its way.
* **Annotations tell callers where a returned reference comes from.** The compiler checks each function on its own, so the signature has to say it. When there's an obvious answer, elision fills it in.
* **Annotations never make anything live longer.** They only describe. To fix a value that dies too early, change where it lives.
* **Give a struct a second lifetime when what comes out of one reference has to outlive the other.** Otherwise one is enough.
* **`T: 'static` doesn't mean the value lives forever.** It means that it doesn't hold any reference that could expire, so you can keep it for as long as you want.
* **You can shorten a lifetime unless somebody could write through it.** Behind a `&mut` or in a `Cell` it has to match exactly, or safe code could store a short-lived reference where a long-lived one is expected.

## Further reading

* [RFC 2094: Non-lexical lifetimes](https://rust-lang.github.io/rfcs/2094-nll.html), the design of the borrow checker that stable Rust uses today. The problem cases at the beginning are worth it on their own.
* [An alias-based formulation of the borrow checker](https://smallcultfollowing.com/babysteps/blog/2018/04/27/an-alias-based-formulation-of-the-borrow-checker/), by Niko Matsakis. The post where Polonius started.
* [Enabling the next iteration of the borrow checker on nightly](https://blog.rust-lang.org/2026/08/04/enabling-polonius-alpha-on-nightly), on what changes with Polonius and what still doesn't compile.
* [Subtyping and Variance](https://doc.rust-lang.org/nomicon/subtyping.html), in the Rustonomicon, and the [same topic](https://doc.rust-lang.org/reference/subtyping.html) in the Rust Reference, which has the complete table.
* [Lifetime elision](https://doc.rust-lang.org/reference/lifetime-elision.html), in the Rust Reference, for the exact rules.
