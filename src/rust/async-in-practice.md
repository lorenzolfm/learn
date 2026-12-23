# Async in Practice

The [Async](async.md) page is about how the machine works: futures, wakers and an executor. This one is about using it, and most of it is about the ways in which async code that compiles does something you didn't expect. All of them come from three facts we already know:

1. A future does nothing unless someone polls it.
2. A task only gives the thread away at an `.await`.
3. A future that's dropped stops where it is.

The examples use Tokio.

## Async Doesn't Mean at the Same Time

This code makes two requests of 100 ms each. How long does it take?

```rust,ignore
let a = fetch(100).await;
let b = fetch(100).await;
```

It takes 200 ms. `.await` means "and then": the second future isn't even created until the first one is done. The *thread* is free while we wait, so other tasks can run, but this task does one thing at a time.

If you want them to wait at the same time you have to say so, and there are two ways:

```rust,ignore
// one task that polls both
let (a, b) = tokio::join!(fetch(100), fetch(100));

// two new tasks
let a = tokio::spawn(fetch(100));
let b = tokio::spawn(fetch(100));
let (a, b) = (a.await.unwrap(), b.await.unwrap());
```

<div class="scene" data-scene="async-join">

```console
one after the other: 201 ms
join!: 101 ms
spawn: 100 ms
```

</div>

They look alike, but they're different things:

| | `join!` | `spawn` |
|---|---|---|
| What you get | one task that polls several futures | a new task |
| Threads | always the same one, they take turns | can be on different threads at the same time |
| Can borrow local variables | yes | no, the future has to be `'static` |
| If you drop it | everything in it is cancelled | dropping the `JoinHandle` leaves the task running |

`spawn` is also the exception to "a future does nothing until you await it": it hands the future to the executor, which starts polling it whether or not you await the handle.

## Don't Block the Executor

The OS can take a thread off the CPU whenever it wants. An executor can't do that to a task. Once it calls `poll`, all it can do is wait for `poll` to return, and that only happens at an `.await` that isn't ready or at the end.

So if a task does something slow without awaiting, **every other task on that thread stops**:

```rust,ignore
async fn tick(start: Instant) {
    for _ in 0..4 {
        time::sleep(Duration::from_millis(50)).await;
        println!("tick at {} ms", start.elapsed().as_millis());
    }
}

fn hash() {
    // stands for any slow work that never awaits
    std::thread::sleep(Duration::from_millis(300));
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    println!("-- hash() on the executor");
    let start = Instant::now();
    tokio::join!(tick(start), async { hash() });

    println!("-- hash() in spawn_blocking");
    let start = Instant::now();
    let _ = tokio::join!(tick(start), task::spawn_blocking(hash));
}
```

<div class="scene" data-scene="async-block">

```console
$ cargo run
-- hash() on the executor
tick at 300 ms
tick at 351 ms
tick at 402 ms
tick at 453 ms
-- hash() in spawn_blocking
tick at 51 ms
tick at 102 ms
tick at 153 ms
tick at 204 ms
```

</div>

Writing `async` in front of `hash` doesn't help. There's no `.await` in it, so it would still run from start to end in a single `poll`.

The usual suspects are `std::thread::sleep`, reading files with `std::fs`, a database client that isn't async, and anything heavy on the CPU, like hashing a password or parsing a huge JSON. For those there's `spawn_blocking`, which runs a normal function on a separate set of threads that are there to be blocked. For long computations, a pool with one thread per core like [rayon](https://docs.rs/rayon) is a better fit.

> By default Tokio has one thread per CPU core, and idle threads steal tasks from the busy ones. That makes this bug harder to see, not less serious: it gets really bad when there are as many blocked tasks as threads, usually in production.

## Cancellation

In most languages, cancelling something is a feature you have to build. In Rust it comes for free: if you stop polling a future and drop it, it's cancelled. It won't go past the `.await` where it was, and its variables are dropped like at the end of any scope:

```rust,ignore
struct Guard;

impl Drop for Guard {
    fn drop(&mut self) {
        println!("guard dropped");
    }
}

async fn work() {
    let _guard = Guard;
    println!("step 1");
    sleep(Duration::from_secs(1)).await;
    println!("step 2"); // never happens
}

#[tokio::main]
async fn main() {
    let r = timeout(Duration::from_millis(50), work()).await;
    println!("{r:?}");
}
```

```console
$ cargo run
step 1
guard dropped
Err(Elapsed(()))
```

This is great, and it's also dangerous. When you read `work` it looks like step 2 always comes after step 1. But **every `.await` is a place where the function may end**, and nothing in the code of the function tells you so. The decision is made by whoever is polling it.

It isn't only `timeout`. `select!` waits for several futures, takes the first one that's ready and **drops the rest**. Web servers commonly drop the future that's handling a request when the client goes away.

### Losing data

Here's a loop that reads five bytes from a connection, and prints something every 50 ms while it waits:

```rust,ignore
loop {
    let mut word = [0; 5];
    let read = server.read_exact(&mut word);
    match timeout(Duration::from_millis(50), read).await {
        Ok(Ok(_)) => {
            println!("got {:?}", str::from_utf8(&word).unwrap());
            break;
        }
        Ok(Err(e)) => panic!("{e}"),
        Err(_) => println!("nothing yet, trying again"),
    }
}
```

The other side sends `hel`, waits for 80 ms and sends `lohello`. This is what we get:

<div class="scene" data-scene="async-cancel">

```console
$ cargo run
nothing yet, trying again
got "lohel"
```

</div>

The first `read_exact` had already taken `hel` from the socket when it was dropped, and the `word` with those bytes is replaced on the next turn of the loop. Keeping `word` outside of the loop wouldn't save us either: how many bytes it had read so far was something only the future knew. There's no error and no panic, and it only happens when the data arrives in more than one piece.

A future is called **cancel safe** if you can drop it before it's done and call it again without losing anything. `read` is cancel safe: either it gives you some bytes or it didn't take any. `read_exact` isn't. The compiler doesn't know the difference, so you have to look for it in the documentation. Tokio has a list in the docs of [`select!`](https://docs.rs/tokio/latest/tokio/macro.select.html#cancellation-safety).

The fix is to keep the future, and give up only on *waiting* for it:

```rust,ignore
let mut word = [0; 5];
{
    let mut read = pin!(server.read_exact(&mut word));
    while timeout(Duration::from_millis(50), read.as_mut()).await.is_err() {
        println!("nothing yet, still waiting");
    }
}
println!("got {:?}", str::from_utf8(&word).unwrap());
```

```console
$ cargo run
nothing yet, still waiting
got "hello"
```

`timeout` now gets a reference to the future. When the time runs out it drops the reference, and the future is still there and knows that it already has three bytes. This is one of the few places where you have to pin something yourself, because we're polling the same future from more than one place and it can't move in between.

The other way out is to `spawn` it. A task belongs to the runtime, so nobody can drop it halfway through by accident.

### The opposite problem

Keeping a future around without polling it can also go wrong. If it's holding something, like an async mutex, and the code that should be polling it is now waiting for that same mutex, nobody can move. It's a deadlock with a single task in it. The people at Oxide ran into this in production, called it [futurelock](https://rfd.shared.oxide.computer/rfd/0609), and wrote down how it happens.

The general rule is the first of our three facts: **a future that isn't being polled isn't making any progress**, even if you can see it right there in a variable.

## Send

Tokio can move a task from one thread to another while it's waiting. When that happens, everything saved in the future goes along. So for `spawn` to accept it, everything that's alive across an `.await` has to be `Send`, which means that it's safe to send to another thread. An `Rc` isn't, because its counter can't be updated from two threads:

```rust,ignore
async fn count() {
    let n = Rc::new(5);
    save(*n).await;
    println!("{n}");
}

#[tokio::main]
async fn main() {
    tokio::spawn(count());
}
```

```text
error: future cannot be sent between threads safely
   --> src/main.rs:13:18
    |
 13 |     tokio::spawn(count());
    |                  ^^^^^^^ future returned by `count` is not `Send`
    |
    = help: within `impl Future<Output = ()>`, the trait `Send` is not implemented for `Rc<u32>`
note: future is not `Send` as this value is used across an await
   --> src/main.rs:7:14
    |
  6 |     let n = Rc::new(5);
    |         - has type `Rc<u32>` which is not `Send`
  7 |     save(*n).await;
    |              ^^^^^ await occurs here, with `n` maybe used later
```

It's a long error, but the note at the end tells you everything: which value, and which `.await`. You can use an `Arc`, or make sure that the value is gone before the `.await` by putting it in its own block.

The guard of a `std::sync::Mutex` is the most common case. If you see this error with one of those, the compiler is doing you a favour: holding a lock while the task is waiting means that whoever wants it blocks a whole thread. Lock, do what you have to do, unlock, and then `.await`. If you really have to hold it across an `.await`, `tokio::sync::Mutex` is made for that.

## When to Use It

Async is good at waiting for many things. Here are ten thousand of them on a single thread:

```rust,ignore
#[tokio::main(flavor = "current_thread")]
async fn main() {
    let start = Instant::now();
    let mut set = JoinSet::new();
    for _ in 0..10_000 {
        set.spawn(sleep(Duration::from_millis(100)));
    }
    while set.join_next().await.is_some() {}
    println!("10000 sleeps of 100 ms: {} ms", start.elapsed().as_millis());
}
```

```console
$ cargo run --release
10000 sleeps of 100 ms: 104 ms
```

It doesn't make anything faster by itself. A request takes as long as it takes, and code that's busy computing gains nothing from an `.await`. If your program does a handful of things at once, or if it spends its time on the CPU, plain threads are simpler and have none of the problems on this page.

## Summary

* **`.await` means "and then".** To wait for several things at once, use `join!` to poll them in the same task or `spawn` to give each one its own.
* **A task gives up its thread only at an `.await`.** Slow code that never awaits stops every other task on that thread. Send it to `spawn_blocking`.
* **Dropping a future cancels it.** Any `.await` can be the last line that runs, and `timeout` and `select!` drop futures all the time.
* **Cancelling at the wrong moment loses data.** Check if what you're awaiting is cancel safe. If it isn't, keep the future and poll it again, or spawn it.
* **A future that isn't being polled isn't making progress**, and if it's holding a lock, neither is anybody else.
* **What lives across an `.await` is saved in the future.** If the task can change threads, all of it has to be `Send`.
* **Async is for waiting, not for computing.** With few tasks or a lot of CPU work, use threads.

## Further reading

* [`tokio::select!`](https://docs.rs/tokio/latest/tokio/macro.select.html): the part on cancellation safety is worth reading in full.
* [`tokio::task`](https://docs.rs/tokio/latest/tokio/task/index.html): `spawn`, `spawn_blocking` and how tasks take turns.
* [RFD 609: Futurelock](https://rfd.shared.oxide.computer/rfd/0609) and [RFD 400: Dealing with cancel safety in async Rust](https://rfd.shared.oxide.computer/rfd/400), from Oxide: what these problems look like in a real system.
