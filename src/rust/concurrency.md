# Concurrency

Everything so far had a single thread: one instruction after another, one stack, one flow. Now we want the program to do more than one thing at a time, and that brings a whole new family of bugs. They're nasty because they depend on timing: the program works on your machine, works in the tests, and then fails once a week in production.

Rust can't save you from all of them, but it takes the worst one off the table, and it does it with the same rules from the [Ownership](ownership.md) and [Borrowing](borrowing.md) chapters.

Two words that usually get mixed up, before we start:

* **Concurrency** is having several tasks in progress at the same time. They may be taking turns on a single core.
* **Parallelism** is having several tasks executing at the same instant. For that you need more than one core.

```text
concurrent, one core      core 1  | A A | B B B | A | B | A A |

parallel, two cores       core 1  | A A A A A |
                          core 2  | B B B B B |
```

You can have the first without the second. Threads give you concurrency, and the operating system decides how much of it is parallel, depending on how many cores are free. The important part is that you don't control when a thread runs or when it's paused. The OS can stop it between any two instructions, so correct code has to be correct for every possible order.

## Threads

`thread::spawn` takes a closure and runs it on a new thread. It gives you back a handle, and calling `join` on it waits for the thread to finish and hands you whatever the closure returned:

```rust
use std::thread;

fn main() {
    let names = vec!["ana", "bia"];

    let t = thread::spawn(move || {
        println!("{names:?}");
        names.len()
    });
    println!("counted {}", t.join().unwrap());
}
```

```console
$ cargo run
["ana", "bia"]
counted 2
```

That `move` in front of the closure isn't decoration. A closure normally borrows what it uses, and without the `move` we get this:

```text
error[E0373]: closure may outlive the current function, but it borrows `names`, which is owned by the current function
 --> src/main.rs:6:27
  |
6 |     let t = thread::spawn(|| {
  |                           ^^ may outlive borrowed value `names`
7 |         println!("{names:?}");
  |                    ----- `names` is borrowed here
  |
note: function requires argument type to outlive `'static`
```

Each thread has its own [stack](../fundamentals/memory.md#the-stack), and all of them share the same heap and the same static data. The drawing shows why borrowing from another thread's stack is a problem:

<div class="scene" data-scene="spawnframe">

```text
   stack of main                    stack of the new thread
 +----------------------+         +----------------------+
 | names.len: 2         | <-------+ &names               |
 | names.cap: 2         |         +----------------------+
 | names.ptr  ----------+---+
 +----------------------+   |     if main returns first,
                            |     &names points at a popped frame
                            v
                       +-------+-------+
           heap        | "ana" | "bia" |
                       +-------+-------+
```

With `move`, the three fields of `names` go to the new thread's stack, and the heap isn't touched.

</div>

That's why `spawn` asks for a closure that is **`'static`**. It doesn't mean that the closure has to live forever. It means that it can't hold a reference to anything that might go away, so it could live forever if it wanted to. Owning everything it uses is the easiest way to get there.

> If you throw the handle away, the thread keeps running on its own. But when `main` returns the whole process ends, and every thread that's still running goes with it.

### Scoped threads

Sometimes we do want to borrow, and we know the threads will be done before the function returns. **Scoped threads** turn that knowledge into something the compiler can check:

```rust
use std::thread;

fn main() {
    let names = vec!["ana", "bia", "caio", "davi"];
    let (left, right) = names.split_at(2);

    thread::scope(|s| {
        s.spawn(|| println!("left:  {left:?}"));
        s.spawn(|| println!("right: {right:?}"));
    }); // both threads are joined here

    println!("still mine: {}", names.len());
}
```

```console
$ cargo run
right: ["caio", "davi"]
left:  ["ana", "bia"]
still mine: 4
```

`scope` doesn't return until every thread that was spawned in it is done, so nothing they borrowed can go away while they're running. Notice that the right half printed first. Next time it might be the other way around.

## Two Threads, One Counter

Now let's have two threads change the same thing. Say we want to count hits:

```rust,ignore
let mut hits = 0;

thread::scope(|s| {
    s.spawn(|| hits += 1);
    s.spawn(|| hits += 1);
});
```

```text
error[E0499]: cannot borrow `hits` as mutable more than once at a time
 --> src/main.rs:8:17
  |
6 |     thread::scope(|s| {
  |                    - has type `&'1 Scope<'1, '_>`
7 |         s.spawn(|| hits += 1);
  |         ---------------------
  |         |       |  |
  |         |       |  first borrow occurs due to use of `hits` in closure
  |         |       first mutable borrow occurs here
  |         argument requires that `hits` is borrowed for `'1`
8 |         s.spawn(|| hits += 1);
  |                 ^^ ---- second borrow occurs due to use of `hits` in closure
  |                 |
  |                 second mutable borrow occurs here
```

The error is long, but it doesn't say a word about threads. It's the rule from the Borrowing chapter, [many readers or one writer](borrowing.md#many-readers-or-one-writer), and it happens to be exactly what we need here.

To get past it we need a type that can be changed through a shared reference, and that knows about threads. The simplest ones are the **atomics**, like `AtomicU64`: integers whose individual reads and writes can't be observed halfway. Ignore the `Relaxed` for now, we'll get to it.

```rust
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::thread;

static HITS: AtomicU64 = AtomicU64::new(0);

fn hit() {
    let n = HITS.load(Relaxed);
    let n = n + 1;
    HITS.store(n, Relaxed);
}

fn main() {
    thread::scope(|s| {
        for _ in 0..2 {
            s.spawn(|| for _ in 0..1_000_000 { hit() });
        }
    });
    println!("{}", HITS.load(Relaxed));
}
```

This compiles. Two threads, a million hits each, so it should print 2000000:

```console
$ cargo run --release
1172898
$ cargo run --release
1201481
$ cargo run --release
1388964
```

Not even close, and different every time. Each `load` and each `store` is fine by itself. The problem is what can happen between them:

<div class="scene" data-scene="lostupdate">

```text
HITS starts at 41

  thread 1            thread 2            HITS
  n = load()   41                         41
                      n = load()   41     41
  n = n + 1    42                         41
                      n = n + 1    42     41
  store(n)                                42
                      store(n)            42     two hits, but only one was counted
```

Of the 20 possible orders, only the two where one thread finishes before the other starts give 43.

</div>

This is called a **lost update**. The fix is to do all of it as one operation, with nothing in between:

```rust,ignore
fn hit() {
    HITS.fetch_add(1, Relaxed);
}
```

Now it prints 2000000 every time. Operations like this are called **read-modify-write** operations. On x86-64 this one becomes a single `lock inc` instruction, and the core keeps the counter for itself while it runs.

### Data race or race condition?

These two sound the same, but they aren't, and the difference tells you what Rust does and doesn't promise.

A **data race** is a very specific thing: two threads access the same memory, at least one of them is writing, at least one of the accesses isn't atomic, and nothing establishes which one comes first. It's **undefined behavior**, just like reading through a dangling pointer. You don't get an old value or a new value, you get a program that means nothing.

A **race condition** is a bug in the logic: the result depends on who gets there first, and one of the possible orders gives the wrong answer. Our counter had one. Every access was atomic, so there was no data race and no undefined behavior, but the number was still wrong.

**Safe Rust rules out data races. It doesn't rule out race conditions**, and it can't, because the compiler doesn't know which orders are wrong for your program. Whether a `load` followed by a `store` is a bug depends on what you meant.

## Send and Sync

So how does the compiler know that an `AtomicU64` can be shared between threads? There's no list of blessed types inside the compiler. What there is are two traits:

* A type is **`Send`** if it's safe to move its values to another thread.
* A type is **`Sync`** if it's safe for several threads to have a reference to the same value. In other words, `T` is `Sync` when `&T` is `Send`.

They have no methods. They're just marks, and functions like `spawn` ask for them: the closure has to be `Send`.

You almost never implement them. The compiler does it for you, based on what the type is made of: if all the fields of a struct are `Send`, so is the struct, and the same goes for `Sync`. A closure is treated like a struct with its captured variables as fields. So one bad field deep inside is enough for the whole thing to stay on its thread.

|                     | `Send` | `Sync` | Why |
|---------------------|--------|--------|-----|
| `i32`, `String`, `Vec<i32>` | yes | yes | behind a `&` they can only be read |
| `AtomicU64`         | yes | yes | every change is atomic |
| `Cell<i32>`, `RefCell<i32>` | yes | no | they change through a `&` without any synchronization |
| `Rc<i32>`           | no | no | the count is shared, and it isn't atomic |
| `Arc<i32>`          | yes | yes | same thing, with an atomic count |
| `Mutex<i32>`        | yes | yes | one thread at a time |
| `*const i32`        | no | no | the compiler knows nothing about it, so it's cautious |

A `Cell` is a good example of the difference. Moving it to another thread is fine, because then only that thread has it. Sharing it isn't, since `hits.set(hits.get() + 1)` is the lost update all over again, and without atomics it's a data race too. So if we swap our counter for a `Cell`:

```text
error[E0277]: `Cell<i32>` cannot be shared between threads safely
 --> src/main.rs:8:17
  |
8 |         s.spawn(|| hits.set(hits.get() + 1));
  |           ----- ^^^^^^^^^^^^^^^^^^^^^^^^^^^ `Cell<i32>` cannot be shared between threads safely
  |           |
  |           required by a bound introduced by this call
  |
  = help: the trait `Sync` is not implemented for `Cell<i32>`
  = note: if you want to do aliasing and mutation between multiple threads, use `std::sync::RwLock` or `std::sync::atomic::AtomicI32` instead
  = note: required for `&Cell<i32>` to implement `Send`
```

The last line is the definition above, at work.

### Why Rc has to stay home

An `Rc` is a pointer that several owners can share. Next to the value, on the heap, there's a count of how many owners there are, and the last one to be dropped frees everything. It isn't even `Send`:

```rust,ignore
let names = Rc::new(vec!["ana", "bia"]);
let other = Rc::clone(&names);

let t = thread::spawn(move || println!("{other:?}"));
```

```text
error[E0277]: `Rc<Vec<&str>>` cannot be sent between threads safely
 --> src/main.rs:8:27
  |
8 |     let t = thread::spawn(move || println!("{other:?}"));
  |             ------------- -------^^^^^^^^^^^^^^^^^^^^^^
  |             |             |
  |             |             `Rc<Vec<&str>>` cannot be sent between threads safely
  |             |             within this `{closure@src/main.rs:8:27: 8:34}`
  |             required by a bound introduced by this call
  |
  = help: within `{closure@src/main.rs:8:27: 8:34}`, the trait `Send` is not implemented for `Rc<Vec<&str>>`
```

We moved `other`, so nobody is sharing that variable. But moving one `Rc` leaves the others behind, and they all point at the same count. Here's what could happen if the compiler let it through:

<div class="scene" data-scene="rcthreads">

```text
                        count   owners
both threads have one     2       2
both clone at once        3       4     each one read 2 and wrote 3
three of them drop        0       1     freed, and somebody is still using it
```

An `Arc` updates the count with `fetch_add` and `fetch_sub`, so no clone gets lost.

</div>

`Arc` is the same thing with an atomic count, and it works between threads. It isn't the default because atomic operations are more expensive, and a single thread doesn't need them.

> The count is all that an `Arc` protects. An `Arc<RefCell<T>>` still can't go to another thread, because both threads would reach the same `RefCell`. An `Arc` is only `Send` if what's inside is both `Send` and `Sync`.

If you write a type around raw pointers and you're sure it's safe, you can say so with `unsafe impl Send for MyType {}`. The compiler will believe you, so you'd better be right.

## Mutex

Atomics are great for one number. For anything bigger we need to keep the other threads away while we work on it. A **mutex**, short for *mutual exclusion*, lets in one thread at a time:

```rust
use std::sync::Mutex;
use std::thread;

fn main() {
    let hits = Mutex::new(0);

    thread::scope(|s| {
        for _ in 0..2 {
            s.spawn(|| {
                for _ in 0..1_000_000 {
                    let mut n = hits.lock().unwrap();
                    *n += 1;
                } // n is dropped: unlocked
            });
        }
    });
    println!("{}", hits.lock().unwrap());
}
```

```console
$ cargo run --release
2000000
```

* The data lives **inside** the mutex. In many languages the lock is one variable and the data is another, and nothing stops you from forgetting the first. Here there's no way to get to the number without calling `lock`.
* `lock` waits until the mutex is free, and gives you a **guard**. The guard works like a `&mut` to what's inside.
* There's no `unlock` to call. The mutex is unlocked when the guard is dropped, like the borrow of a [`RefCell`](borrowing.md#refcell). If you want to let go earlier, call `drop(guard)`.

And you can't keep a reference to the data after unlocking, because it borrows from the guard. That's the borrow checker doing its thing again.

If the threads aren't scoped, you'll usually see it as an `Arc<Mutex<T>>`: the `Arc` gives every thread an owner, and the `Mutex` lets them change what's inside.

### Poisoning

What's the `unwrap` for? If a thread panics while it's holding the guard, the data might be halfway through a change. The guard is dropped, so the mutex is unlocked, but it's also marked as **poisoned**, and from then on `lock` returns an `Err`:

```rust
use std::sync::Mutex;
use std::thread;

fn main() {
    let names = Mutex::new(vec!["ana"]);

    let _ = thread::scope(|s| {
        s.spawn(|| {
            let mut names = names.lock().unwrap();
            names.push("bia");
            panic!("halfway through");
        })
        .join()
    });

    println!("poisoned: {}", names.is_poisoned());
    let names = names.lock().unwrap_or_else(|e| e.into_inner());
    println!("{names:?}");
}
```

```console
$ cargo run
thread '<unnamed>' (620543) panicked at src/main.rs:11:13:
halfway through
poisoned: true
["ana", "bia"]
```

So `lock().unwrap()` means "if someone panicked in here, I'd rather panic too". It's a warning and not a barrier: the error carries the guard inside, and `into_inner` gives it to you if you know that the data is fine.

Not everybody likes this. As of Rust 1.100, there's a `std::sync::nonpoison` module with locks that don't do it, but it only works on nightly. On stable, the locks in `std::sync` poison.

### What a mutex doesn't fix

A mutex protects the data for as long as you hold the guard, and not a moment longer:

```rust,ignore
fn withdraw(balance: &Mutex<i64>, amount: i64) {
    if *balance.lock().unwrap() >= amount { // locked, read, unlocked
        *balance.lock().unwrap() -= amount; // locked again
    }
}
```

With 100 in the account and two threads withdrawing 80, both can pass the check before either of them takes the money. In one test of 20,000 runs, the balance went below zero twice. In the next one it didn't happen at all. It's a race condition in completely safe code, with everything behind a mutex, and good luck finding it with a unit test. The fix is to lock once and keep the guard for both the check and the change.

The other classic is the **deadlock**. To move money between accounts we need both of them locked:

```rust,ignore
fn transfer(from: &Mutex<i64>, to: &Mutex<i64>, amount: i64) {
    let mut from = from.lock().unwrap();
    let mut to = to.lock().unwrap();
    *from -= amount;
    *to += amount;
}
```

One thread calls `transfer(&ana, &bia, 10)` while another one calls `transfer(&bia, &ana, 10)`:

<div class="scene" data-scene="deadlock">

```text
  thread 1                    thread 2
  lock ana      got it        lock bia      got it
  lock bia      waiting       lock ana      waiting

  thread 1 waits for thread 2, which waits for thread 1.
```

If both threads lock ana first, one of them waits at the first lock, holding nothing, and the other one can finish.

</div>

Try it in a loop from two threads. In a test with a hundred thousand transfers each, it finished without a problem. With two million, it got stuck three times out of three. No panic, no error, it just sits there. Rust doesn't prevent deadlocks. The usual ways out are to always take the locks in the same order, or to never hold more than one.

You don't even need two threads: locking a mutex again while you're still holding its guard will either block forever or panic.

### RwLock

An `RwLock` is a mutex that knows the difference between reading and writing: any number of readers, or one writer. It's the borrowing rule once more, and it's what a `RefCell` would be if it waited instead of panicking.

It sounds like it's always better, but it's not free. Every reader still has to write to the lock, to say that it's there, and the readers end up fighting over that. If you only hold the lock for a moment, a plain `Mutex` is often just as fast. `RwLock` is for long reads and few writes. As always, measure it.

> There's a neat consequence in the traits. A `Mutex<Cell<i32>>` is `Sync`, since only one thread at a time gets to the `Cell`. An `RwLock<Cell<i32>>` isn't, because two readers would get there together.

## Channels

The other approach is to not share at all. With a **channel**, one side sends values and the other one receives them:

```rust
use std::sync::mpsc;
use std::thread;

fn main() {
    let (tx, rx) = mpsc::channel();

    for id in 0..3 {
        let tx = tx.clone();
        thread::spawn(move || tx.send(format!("hello from {id}")).unwrap());
    }
    drop(tx); // or the loop below never ends

    for msg in rx {
        println!("{msg}");
    }
}
```

```console
$ cargo run
hello from 0
hello from 1
hello from 2
```

`mpsc` stands for *multiple producer, single consumer*: you can clone the sender, but there's only one receiver. The loop ends when all the senders are gone, and that's why we have to drop ours.

This is where ownership really shines. `send` takes the value by move, so once you've sent it you can't touch it anymore:

```text
error[E0382]: borrow of moved value: `s`
 --> src/main.rs:7:16
  |
6 |     tx.send(s).unwrap();
  |             - value moved here
7 |     println!("{s}");
  |                ^ value borrowed here after move
```

For a `String` that's the usual 24 bytes. The letters aren't copied, and nobody else can be looking at them.

> `mpsc::channel` has no limit. If the receiver is slower than the senders, messages pile up until you run out of memory. `mpsc::sync_channel(n)` holds up to `n` and makes the senders wait.

## Memory Ordering

Time to talk about that `Relaxed`. For our counter it was enough, because the counter was the only thing that mattered. Things change when one variable says something about **another** one:

```rust
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering::Relaxed};
use std::thread;

static DATA: AtomicU64 = AtomicU64::new(0);
static READY: AtomicBool = AtomicBool::new(false);

fn main() {
    thread::scope(|s| {
        s.spawn(|| {
            DATA.store(42, Relaxed);
            READY.store(true, Relaxed);
        });
        s.spawn(|| {
            while !READY.load(Relaxed) {}
            println!("{}", DATA.load(Relaxed));
        });
    });
}
```

It reads like it can only print 42: the data is written before the flag. But **this program is allowed to print 0**. The order you wrote is only a promise to the thread that runs it. Two different things can change it for everybody else.

**The compiler can reorder.** It has to keep the meaning of the code for a single thread, and beyond that it can move, merge and remove memory accesses. Look at this function, where `data` is an `UnsafeCell<u64>`, so a plain, non-atomic number:

```rust,ignore
pub fn publish(data: &UnsafeCell<u64>, ready: &AtomicBool) {
    unsafe { *data.get() = 1 };
    ready.store(true, Relaxed);
    unsafe { *data.get() = 2 };
}
```

```text
with Relaxed                          with Release

mov  byte ptr [rsi], 1    ready       mov  qword ptr [rdi], 1   data = 1
mov  qword ptr [rdi], 2   data = 2    mov  byte ptr [rsi], 1    ready
ret                                   mov  qword ptr [rdi], 2   data = 2
                                      ret
```

With `Relaxed`, the compiler noticed that this thread never reads the 1 and threw that write away. When `ready` becomes true, nothing has been written to `data` yet. (Reading `data` from another thread at that moment would be a data race. This is only to see what the compiler does.)

**The CPU can reorder too.** Memory is slow, so a core doesn't wait for a write to be visible to the others before moving on. It also starts reads early. Even if the instructions are in the right order, another core may see their effects in a different one.

### Acquire and Release

We need to say "whoever sees this flag must also see everything I did before it". That takes a pair:

* **`Release`** goes on the store. Everything this thread did before stays before it.
* **`Acquire`** goes on the load. Everything this thread does after stays after it.

When an `Acquire` load reads the value written by a `Release` store, everything the first thread did before the store is visible to the second one after the load. In our program, that's `READY.store(true, Release)` and `READY.load(Acquire)`. `DATA` can stay `Relaxed`.

<div class="scene" data-scene="publish">

```text
  Relaxed                              Release and Acquire

  thread 1          thread 2           thread 1          thread 2
  DATA = 42                            DATA = 42
  READY = true ---> sees READY         READY = true ---> sees READY
                    reads DATA: 0                        reads DATA: 42
  (DATA arrives later)                 (DATA can't arrive after READY)
```

</div>

The drawing isn't what's physically inside the chip. It's a way to think that follows the rules: each thread has its own view of the memory, and other threads' writes reach it at some point. With `Relaxed`, each variable makes its own way there.

The formal name for this is **happens-before**. If A happens before B, then B sees the effects of A. Inside a thread, each line happens before the next one. Between threads, it only exists where something creates it:

* a `Release` store and the `Acquire` load that reads its value,
* unlocking a mutex and the next `lock` of the same mutex,
* `spawn` and the beginning of the new thread,
* the end of a thread and the `join` that waits for it,
* sending a message and receiving it.

And it chains: if A happens before B, and B before C, then A happens before C. This is what turns "at the same time" into something precise. A data race is what you get when two accesses touch the same memory, one of them writes, one of them isn't atomic, and neither happens before the other. The names come from locks, by the way: you *acquire* a lock and then *release* it, and that's exactly what a mutex does inside. If all you use are mutexes and channels, you get all of this for free.

### What they don't guarantee

Most of the confusion lives here:

* **They don't make anything arrive sooner.** Thread 2 can look and find `false` many times after thread 1 has written `true`. The promise is about what else you see once you see it.
* **They only work as a pair.** `Release` with a `Relaxed` load gives you nothing, and neither does `Acquire` with a `Relaxed` store.
* **They only work through the same variable.** You have to read the value that the other thread released. If you read an older one, there's no relationship.
* **They only cover what came before the store.** What thread 1 writes after the `Release` can show up earlier or later, there are no promises about it.
* **They don't turn two operations into one.** A `load(Acquire)` followed by a `store(Release)` loses updates just like the relaxed ones.

### It works on my machine

Run the relaxed version 5,000 times on an x86-64 PC and it will most likely print 42 every time. You could run it for a week and conclude that it's correct. This is what each operation compiles to:

| | x86-64 | ARM (aarch64) |
|---|---|---|
| `load(Relaxed)`  | `mov` | `ldr` |
| `load(Acquire)`  | `mov` | `ldar` |
| `load(SeqCst)`   | `mov` | `ldar` |
| `store(Relaxed)` | `mov` | `str` |
| `store(Release)` | `mov` | `stlr` |
| `store(SeqCst)`  | `xchg` | `stlr` |

On x86-64, a relaxed store and a release store are the same instruction. The hardware already keeps stores in order, and loads in order, as far as other cores can tell. So a wrong ordering often makes no difference, unless the compiler takes advantage of it. ARM doesn't give you that for free, which is why it has special instructions, and why the same program can break the day it runs on a phone, on a newer Mac or on an ARM server.

You don't need an ARM machine to see it, though. **Miri** is an interpreter for Rust programs that looks for undefined behavior, and it also simulates some of these effects. These are both versions with 32 different seeds:

```text
READY with Relaxed               15 times 42, 17 times 0
READY with Release and Acquire   32 times 42
```

### SeqCst

There's one more ordering. **`SeqCst`**, short for *sequentially consistent*, does what `Acquire` and `Release` do, and adds one thing: all the `SeqCst` operations of the program happen in a **single order that every thread agrees on**.

When does that matter? When two threads each write one variable and then read the other one's:

```rust,ignore
// thread 1                    // thread 2
X.store(true, Release);        Y.store(true, Release);
let y = Y.load(Acquire);       let x = X.load(Acquire);
```

Somebody has to go first, so at least one of them should see the other's `true`, right? Nope. Both can read `false`. There's no pair here: each thread is releasing one variable and acquiring a different one. And this time even x86-64 shows it. Each core puts its store in a small buffer and goes on to the load before the store gets out. Here are three tests of a million rounds each, on a Ryzen:

```text
Release and Acquire   both read false in 64442, 51101 and 12806 rounds
SeqCst                both read false in 0, 0 and 0 rounds
```

So `SeqCst` is sometimes necessary, and that `xchg` in the table is what pays for it. What it's not is a magic fix:

* It doesn't make a `load` and a `store` atomic together. If you change our first counter to use `SeqCst` everywhere, it still loses hits. One run printed 1713840.
* The single order only includes `SeqCst` operations. If one side uses something weaker, the guarantee is gone.
* It doesn't make writes arrive sooner either.

If the logic is broken, a stronger ordering won't save it. "I'll put `SeqCst` everywhere just in case" usually means that nobody has worked out why the code is correct.

|          | What it guarantees | Good for |
|----------|--------------------|----------|
| `Relaxed` | the operation is atomic, and everybody agrees on the order of changes to that one variable | counters, statistics |
| `Release` and `Acquire` | what came before the store is visible after the load | flags, locks, handing over data |
| `SeqCst` | the same, plus one order for all of them | when several variables have to agree |

> For operations that both read and write, like `fetch_add`, there's also `AcqRel`: `Acquire` for the read, `Release` for the write.

### compare_exchange

`fetch_add` is fine when we always want to add. What if it depends on the value? Say we're selling 1000 tickets and we can't sell the one that doesn't exist. Checking first and subtracting later is the `withdraw` bug again. We need "change it to this, but **only if it's still what I think it is**":

```rust
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};
use std::thread;

static LEFT: AtomicU64 = AtomicU64::new(1000);

fn buy() -> bool {
    let mut left = LEFT.load(Relaxed);
    while left > 0 {
        match LEFT.compare_exchange(left, left - 1, Relaxed, Relaxed) {
            Ok(_) => return true,
            Err(now) => left = now, // it changed under us: decide again
        }
    }
    false
}

fn main() {
    let sold: usize = thread::scope(|s| {
        let buyers: Vec<_> = (0..8)
            .map(|_| s.spawn(|| (0..500).filter(|_| buy()).count()))
            .collect();
        buyers.into_iter().map(|b| b.join().unwrap()).sum()
    });
    println!("sold {sold}, left {}", LEFT.load(Relaxed));
}
```

```console
$ cargo run --release
sold 1000, left 0
```

* If `LEFT` still holds `left`, it's replaced and we get `Ok`. If not, nothing is written, and the `Err` tells us what's there now.
* It takes two orderings, one for when it works and one for when it fails. A failure doesn't write anything, so the second one can't be `Release`.
* There's also `compare_exchange_weak`, which may fail even when the value matches. It's cheaper on some ARM chips, and since you're already in a loop, one more round doesn't hurt.
* The standard library already has this loop: it's called `try_update`.

A mutex starts like this: try to change `unlocked` to `locked` with `Acquire`, and if that fails, wait. Unlocking writes `unlocked` back with `Release`. That's really what's in the standard library on Linux.

### Tools

Tests aren't good at finding these bugs, because a test sees one order out of thousands. These see more:

* **Miri** runs your program or your tests in an interpreter and reports data races and other undefined behavior. With `-Zmiri-many-seeds` it tries many schedules. It's slow, it needs nightly, and it doesn't cover everything.
* **ThreadSanitizer** adds checks to the compiled program and reports the data races that happen while it runs. Much faster than Miri, also nightly, and it only finds races, not race conditions.
* **Loom** runs a small test over and over, going through the orders and the values that the memory model allows. You have to use its own versions of the atomics and of `thread`, and keep the test tiny. It's what you want if you're writing your own lock or queue.

Here's Miri with a `static mut` counter, incremented by two threads inside `unsafe`:

```text
error: Undefined Behavior: Data race detected between (1) non-atomic write on thread `unnamed-1`
       and (2) non-atomic read on thread `unnamed-2` at alloc1
 --> src/main.rs:8:29
  |
8 |         s.spawn(|| unsafe { HITS += 1 });
  |                             ^^^^^^^^^ (2) just happened here
  |
help: and (1) occurred earlier here
 --> src/main.rs:7:29
  |
7 |         s.spawn(|| unsafe { HITS += 1 });
  |                             ^^^^^^^^^
```

## Sharing Is Slow

Correct isn't the same as fast. If two threads keep writing to the same variable they spend most of the time waiting for each other, even without a lock. That's **contention**. A core can only write to memory that it has in its own cache, and only while no other core has a copy, so the variable has to travel back and forth.

You can also get that without sharing anything:

<div class="scene" data-scene="falseline">

```text
one cache line, 64 bytes
+-----+-----+-----+-----+-----+-----+-----+-----+
|  A  |  B  |     |     |     |     |     |     |
+-----+-----+-----+-----+-----+-----+-----+-----+
 core 1 core 2
 writes writes

Each write needs the whole line, so it keeps travelling between the two cores.
```

</div>

That's **false sharing**. The fix is to keep them apart by giving each one more alignment than it needs:

```rust,ignore
#[repr(align(128))]
struct Padded(AtomicU64);
```

> Why 128 if the line has 64 bytes? Because many Intel CPUs fetch lines in pairs, and some ARM cores have lines of 128. The standard library uses 128 on both, for the same reason.

Here are two threads doing 50 million `fetch_add` each. The machine was busy with other things and the numbers moved around a lot, so take them as a rough idea:

|                              | ns per add, 9 runs |
|------------------------------|-------------------|
| Both add to the same counter | 10 to 19 |
| One counter each, same line  | 11 to 19 |
| One counter each, padded     | 4 to 5 |

Two separate counters in the same line are as slow as a single shared one. Same code, same work, and only the address changed. The best fix for contention is to share less: let each thread count in a local variable, and add them all up in the end.

## Summary

* **Concurrency is about tasks in progress, parallelism is about tasks running at the same instant.** You don't control when a thread runs, so the code has to be right for every order.
* **A data race is undefined behavior, a race condition is a wrong answer.** Safe Rust rules out the first. The second one, and deadlocks, are still on you.
* **A load followed by a store loses updates.** Use a single operation, like `fetch_add` or `compare_exchange`, or hold a lock during the whole thing.
* **`Send` means it can move to another thread, `Sync` means it can be shared.** The compiler works them out from the fields. `Rc` is neither because its count isn't atomic. `Arc` fixes the count, `Mutex` fixes what's inside.
* **`spawn` wants a closure that owns what it uses.** To borrow, use `thread::scope`, which waits for its threads.
* **A `Mutex` owns its data, and the guard is the key.** It's unlocked when the guard is dropped, and poisoned if someone panics while holding it.
* **The compiler and the CPU both reorder memory accesses.** `Release` and `Acquire` on the same variable make everything before the store visible after the load. They don't make it arrive sooner.
* **x86-64 hides ordering mistakes, and `SeqCst` doesn't fix broken logic.** Test with Miri, ThreadSanitizer or Loom.
* **Writing to shared memory is expensive**, even when two variables only share a cache line.

A thread is a heavy thing to have around just to wait for the network, and the page about async is about how to have thousands of tasks waiting without a thread for each of them.

## Further reading

* [Data Races and Race Conditions](https://doc.rust-lang.org/nomicon/races.html) and [Send and Sync](https://doc.rust-lang.org/nomicon/send-and-sync.html), in the Rustonomicon.
* The docs of [`std::sync::atomic`](https://doc.rust-lang.org/std/sync/atomic/index.html), with the exact definition of a data race in Rust.
* [Rust Atomics and Locks](https://marabos.nl/atomics/), by Mara Bos. The whole book is free to read online, and it's the best thing there is on this topic.
* [Hardware Memory Models](https://research.swtch.com/hwmm), by Russ Cox, on what x86 and ARM really do.
* [Loom](https://docs.rs/loom) and [Miri](https://github.com/rust-lang/miri), whose docs also say what they can't find.
