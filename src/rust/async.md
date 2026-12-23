# Async

Most programs spend their time waiting. A server waits for a request, then for the database, then for the client to receive the response. The work the CPU does between one wait and the next is usually tiny.

The simplest way to wait is to block: you ask the OS for something, and it puts your thread to sleep until the answer is there. If you want to wait for many things at once, you create many threads. That works well, up to a point. Each thread needs its own [stack](../fundamentals/memory.md#the-stack), and the OS has to switch between them, just so that they can all sit there doing nothing.

Async is another way of doing it: **many tasks share a few threads, and a task that has to wait gives its thread away to one that doesn't**.

<div class="scene" data-scene="async-wait">

```text
one after the other, one thread                               600 ms
  rice   [#____________________________#]
  egg                                   [#________#]
  bread                                             [#__________________#]

one thread each, three threads                                300 ms
  rice   [#____________________________#]
  egg    [#________#]
  bread  [#__________________#]

async, one thread                                             300 ms
  rice   [#____________________________#]
  egg     [#________#]
  bread    [#__________________#]

  # is work, _ is waiting
```

</div>

In Rust, the language gives you surprisingly little of this: the `async` and `.await` keywords and a couple of types. The part that actually runs things is a library, and most people use [Tokio](https://tokio.rs). That makes async feel like magic, so on this page we'll go through all the pieces and end up writing that library ourselves, in less than a hundred lines.

## Futures

Here's an `async` function:

```rust
async fn greet() -> usize {
    println!("hello");
    5
}

fn main() {
    let f = greet();
    println!("f takes {} byte", size_of_val(&f));
    drop(f);
}
```

```console
$ cargo run
f takes 1 byte
```

Look at what's missing: it never printed "hello". Calling an `async` function doesn't run it. It gives you a value that represents the work, called a **future**, and nothing happens until someone runs that value. If you drop it, the work never happens.

> This is different from JavaScript or C#, where calling an async function starts it right away.

A future is any type that implements this trait:

```rust,ignore
trait Future {
    type Output;

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<Self::Output>;
}

enum Poll<T> {
    Ready(T),
    Pending,
}
```

Ignore `Pin` and `Context` for now, we'll get to both. What's left is a single method. **`poll` means "go as far as you can without waiting"**, and there are two possible answers:

* `Ready(value)`: I'm done, here's the result.
* `Pending`: I can't go any further right now.

There's nothing special about it. We can write a future by hand and poll it ourselves, with no `async`, no `.await` and no library:

```rust
use std::future::Future;
use std::pin::{Pin, pin};
use std::task::{Context, Poll, Waker};

struct Countdown(u32);

impl Future for Countdown {
    type Output = &'static str;

    fn poll(mut self: Pin<&mut Self>, _cx: &mut Context<'_>) -> Poll<&'static str> {
        if self.0 == 0 {
            return Poll::Ready("liftoff");
        }
        self.0 -= 1;
        Poll::Pending
    }
}

fn main() {
    let mut f = pin!(Countdown(2));
    let mut cx = Context::from_waker(Waker::noop());

    println!("{:?}", f.as_mut().poll(&mut cx));
    println!("{:?}", f.as_mut().poll(&mut cx));
    println!("{:?}", f.as_mut().poll(&mut cx));
}
```

```console
$ cargo run
Pending
Pending
Ready("liftoff")
```

Notice that `poll` always returns. It never blocks the thread. All the state the future needs in order to continue later is in the future itself, in this case a `u32`.

## What the Compiler Makes

Writing that by hand for real code would be painful, and that's what `async` is for. The compiler takes the body of your function and turns it into a type that implements `Future`, a **state machine** with one state for each place where it can stop. The places where it can stop are the `.await`s.

<div class="scene" data-scene="async-states">

```rust,ignore
async fn order() -> u32 {
    let table = 7;
    let food = cook().await;
    let bill = food * 2;
    pay(bill).await;
    table
}
```

Roughly, the compiler turns it into this:

```rust,ignore
enum Order {
    NotStarted,
    AtCook { table: u32, waiting_on: Cook },
    AtPay { table: u32, waiting_on: Pay },
    Finished,
}
```

Each call to `poll` picks up at the current state, runs until something returns `Pending`, saves the new state and returns.

</div>

This is the most important idea on the page, so let's go through it again:

* A normal function keeps its variables in its stack frame. If it has to wait, the frame has to stay there, and so does the thread it belongs to.
* An `async` function keeps the variables it'll need later **in the future**. When it has to wait, the frame is popped like any other and the thread can go do something else.

What about `.await`? It polls the future you give it. If it's `Ready`, you get the value and the code goes on. If it's `Pending`, your function returns `Pending` too. So it isn't "block here until it's done". It's "if this isn't done, leave, and come back to this same point".

Only what's used after an `.await` has to be saved. You can see it in the size of the future:

```rust
async fn pause() {}

async fn across() -> u8 {
    let big = [1u8; 1024];
    pause().await;
    big[0] // big is used after the await, so it's saved
}

async fn before() -> u8 {
    let first = {
        let big = [1u8; 1024];
        big[0]
    }; // big is gone before the await
    pause().await;
    first
}

fn main() {
    println!("across: {} bytes", size_of_val(&across()));
    println!("before: {} bytes", size_of_val(&before()));
}
```

```console
$ cargo run
across: 1026 bytes
before: 3 bytes
```

The compiler knows the exact size of every future, so it doesn't have to allocate anything on the heap for them. A thread, on the other hand, has to reserve a stack without knowing how much of it will be used.

## Who Calls poll?

An `async` function polls the futures it awaits. But somebody has to poll the first one. You can't `.await` in a normal `main`, because `.await` only works inside another `async` function.

That somebody is the **executor**. It's a normal function, with a loop, that takes futures and polls them until they're done. A future that was handed to an executor to be run on its own is called a **task**.

Now, when should it poll them? It could go around in circles asking every task "are you done?", but that would keep a CPU at 100% to do nothing. What we want is for the executor to sleep, and to be told when there's a reason to poll again.

That's what the `Context` is for. It carries a **`Waker`**, which is a handle to the task being polled. The deal between a future and its executor is this:

1. The executor passes a waker every time it calls `poll`.
2. If the future returns `Pending`, it has to make sure that somebody will call `wake()` on that waker when it's worth polling again.
3. The executor doesn't have to poll the task until that happens.

<div class="scene" data-scene="async-wake">

```text
         +----------------------- ready queue <------------------+
         |                                                       |
         v                                                       |
   executor: poll(task, waker)                                 wake()
         |                                                       |
         +--> Ready: the task is done                            |
         |                                                       |
         +--> Pending: somebody keeps the waker --- time passes -+
```

If nobody keeps the waker, nobody calls `wake()`, and the task is never polled again.

</div>

Notice that `wake()` doesn't run the task and doesn't carry a result. It just says "poll this one again". The future finds out what changed by itself when it's polled.

### A task is a tree of futures

A real task isn't a single future. It's an `async` function that awaits another, that awaits another, until you get to one that doesn't await anything. Those are called **leaf futures**: a timer, a socket, a channel. They're written by hand like our `Countdown`, and they're the ones that do something with the waker.

<div class="scene" data-scene="async-tree">

```text
 executor --poll--> serve() --poll--> order() --poll--> timer
                                                          | keeps the waker
 executor <-Pending- serve() <-Pending- order() <-Pending-+

 later:  timer --wake()--> ready queue, straight to the task
```

</div>

This is why your own `async` code never has to think about wakers. The `Context` is passed down on every `.await`, and only the leaf cares.

## Let's Build One

We have all the pieces, so let's write an async runtime with nothing but the standard library. First, the leaf future, a timer:

```rust,ignore
struct Shared {
    done: bool,
    waker: Option<Waker>,
}

struct Timer(Arc<Mutex<Shared>>);

fn timer(ms: u64) -> Timer {
    let shared = Arc::new(Mutex::new(Shared { done: false, waker: None }));
    let theirs = shared.clone();
    thread::spawn(move || {
        thread::sleep(Duration::from_millis(ms));
        let mut shared = theirs.lock().unwrap();
        shared.done = true;
        if let Some(waker) = shared.waker.take() {
            waker.wake(); // "poll me again"
        }
    });
    Timer(shared)
}

impl Future for Timer {
    type Output = ();

    fn poll(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<()> {
        let mut shared = self.0.lock().unwrap();
        if shared.done {
            return Poll::Ready(());
        }
        shared.waker = Some(cx.waker().clone()); // who to call when it's time
        Poll::Pending
    }
}
```

* `poll` checks if the time has passed. If it hasn't, it saves the waker and returns.
* It saves the waker on **every** poll, replacing the old one. A future can be moved to another task between polls, so only the most recent waker counts.
* Yes, this timer uses a thread to sleep, which defeats the purpose. We'll come back to that.

Then the executor:

```rust,ignore
type Job = Pin<Box<dyn Future<Output = ()> + Send>>;

struct Task {
    job: Mutex<Option<Job>>,
    queue: Sender<Arc<Task>>,
}

impl Wake for Task {
    fn wake(self: Arc<Self>) {
        let _ = self.queue.send(self.clone()); // back in the queue
    }
}

fn spawn(queue: &Sender<Arc<Task>>, f: impl Future<Output = ()> + Send + 'static) {
    let job = Mutex::new(Some(Box::pin(f) as Job));
    let task = Arc::new(Task { job, queue: queue.clone() });
    queue.send(task).unwrap();
}

fn run(ready: Receiver<Arc<Task>>) {
    while let Ok(task) = ready.recv() { // sleeps while the queue is empty
        let waker = Waker::from(task.clone());
        let mut cx = Context::from_waker(&waker);
        let mut slot = task.job.lock().unwrap();
        if let Some(job) = slot.as_mut() {
            if job.as_mut().poll(&mut cx).is_ready() {
                *slot = None; // finished: drop the future
            }
        }
    }
}
```

* The ready queue is a channel from the standard library.
* A `Task` is a future plus a way to put itself back in the queue. That's all `wake` does. The standard library turns anything that implements `Wake` into a `Waker`.
* `run` is the loop from the drawing.

And the program:

```rust,ignore
async fn cook(what: &'static str, ms: u64, start: Instant) {
    println!("{:>3} ms  {what} goes in", start.elapsed().as_millis());
    timer(ms).await;
    println!("{:>3} ms  {what} is ready", start.elapsed().as_millis());
}

fn main() {
    let start = Instant::now();
    let (queue, ready) = channel();
    spawn(&queue, cook("rice", 300, start));
    spawn(&queue, cook("egg", 100, start));
    spawn(&queue, cook("bread", 200, start));
    drop(queue); // we won't spawn anything else
    run(ready);
    println!("{:>3} ms  dinner", start.elapsed().as_millis());
}
```

```console
$ cargo run
  0 ms  rice goes in
  0 ms  egg goes in
  0 ms  bread goes in
100 ms  egg is ready
200 ms  bread is ready
300 ms  rice is ready
300 ms  dinner
```

Three tasks, all of them running on the main thread, and it takes as long as the slowest one[^imports].

Try to delete the line that saves the waker:

```console
$ cargo run
  0 ms  rice goes in
  0 ms  egg goes in
  0 ms  bread goes in
  0 ms  dinner
```

Nothing got cooked. In our executor the wakers are the only thing keeping a waiting task alive, so when they're lost the tasks are dropped and the program ends. Tokio keeps track of its main task, so there you'd get a program that hangs forever. If you ever write a future by hand and it gets stuck, the waker is the first place to look.

### The missing piece

A runtime that uses a thread for each timer isn't very useful. A real one has a **reactor**, a single place that waits for everything at the same time. On Linux it's built on `epoll`, which lets you hand the OS a list of thousands of sockets and sleep until something happens to any of them.

The leaf futures of Tokio register with the reactor instead of starting a thread. When the OS says that a socket has data, the reactor calls the waker of whoever was waiting for that socket. Everything else works just like in our version.

So this is what's in an async runtime:

| Piece | What it does | Where it comes from |
|---|---|---|
| Future | remembers where it stopped | the compiler, from your `async fn` |
| Leaf future | knows what it's waiting for, keeps the waker | the runtime |
| Waker | puts a task back in the queue | the executor |
| Executor | polls the tasks in the queue | the runtime |
| Reactor | waits for the OS and calls the wakers | the runtime |

## Pin

There's one thing we've been ignoring: `poll` doesn't take a `&mut self`, it takes a `Pin<&mut Self>`.

The reason is in how variables are saved. This is perfectly normal code:

<div class="scene" data-scene="async-pin">

```rust,ignore
async fn reply() {
    let text = [b'h', b'i'];
    let r = &text;
    send(r).await;
    log(r);
}
```

```text
   the future, moved                 the place where it was
 +----------------------+          +----------------------+
 | state: at send()     |          | (given back)         |
 | text:  h i           |          | text:  h i           | <--+
 | r  ------------------+---+      |                      |    |
 +----------------------+   |      +----------------------+    |
                            +----------------------------------+
```

</div>

`r` is used after the `.await`, so both `r` and the `text` it refers to have to be saved in the future, and `r` is a reference to `text`. So we have a value with a pointer to itself. We know from [Ownership](ownership.md#moves) that a move copies the bytes and doesn't fix anything inside them. If someone moved this future after it was polled, `r` would be a dangling pointer.

`Pin` is how Rust rules that out. A `Pin<&mut T>` is a mutable reference with a promise attached: **the value it points at won't be moved again until it's dropped**. Since `poll` asks for a `Pin`, you can't poll a future without making that promise first.

A few things that are easy to get wrong:

* **`Pin` doesn't do anything at runtime.** It doesn't lock memory and the compiler doesn't treat it in a special way. It's a wrapper around a pointer that doesn't let safe code get a plain `&mut` to the value, because with a `&mut` you could `mem::swap` it away.
* **It pins the value, not the pointer.** You can move a `Pin<Box<T>>` as much as you like. What stays in place is what it points at:

```rust,ignore
let a: Pin<Box<_>> = Box::pin(reply());
println!("box at {:p}, future at {:p}", &a, &*a);
let b = a; // moves the box, not the future
println!("box at {:p}, future at {:p}", &b, &*b);
```

```console
box at 0x7ffe78692a68, future at 0x5a72f49ecd50
box at 0x7ffe78692ad8, future at 0x5a72f49ecd50
```

* **A future can be moved before it's polled.** It hasn't run, so there are no references in it yet. That's why you can return futures from functions and pass them to `spawn`.
* **Most types don't care.** An `i32`, a `String` or our `Timer` have no pointers to themselves, so moving them is always fine. Those types are `Unpin`, and for them `Pin` has no effect. The futures that come out of `async` functions are not.

In day-to-day code you'll rarely see it, because `.await` and `spawn` do the pinning for you. When the compiler complains that something "cannot be unpinned", what it's asking is for you to choose a place where the future will stay: `Box::pin(f)` puts it on the heap, and `pin!(f)` keeps it in the current function.

## Summary

* **Async is for waiting.** Many tasks share a few threads, and a task that has to wait gives the thread away.
* **A future is a value that does nothing until it's polled.** `poll` goes as far as it can without waiting and returns `Ready` or `Pending`. It never blocks.
* **The compiler turns an `async fn` into a state machine.** Each `.await` is a place where it can stop, and what's needed afterwards is saved in the future and not on the stack. That's why the thread is free while the task waits.
* **The executor polls, the waker says when.** A future that returns `Pending` has to make sure that someone will call `wake()`. If nobody does, the task is never polled again.
* **`wake()` only puts the task back in the queue.** The executor polls it from the top, and the poll goes down to the leaf future.
* **Rust doesn't come with a runtime.** The language gives you the futures, and a library brings the executor and the reactor.
* **`Pin` is a promise that a value won't move.** Futures can hold pointers to themselves, and moving them after they've been polled would leave those pointers dangling.

Knowing how it works also explains most of the ways in which it goes wrong. That's what the [next page](async-in-practice.md) is about.

## Further reading

* [`Future::poll`](https://doc.rust-lang.org/std/future/trait.Future.html#tymethod.poll) and [`Waker`](https://doc.rust-lang.org/std/task/struct.Waker.html) in the standard library: the exact contract.
* [`std::pin`](https://doc.rust-lang.org/std/pin/index.html): long, but it's the best explanation of `Pin` there is.
* [Why async Rust?](https://without.boats/blog/why-async-rust/), by one of the people who designed it: why Rust ended up with this and not green threads or callbacks.
* [Async in depth](https://tokio.rs/tokio/tutorial/async), from the Tokio tutorial: another small runtime, built step by step.

[^imports]: To run it yourself, put the three blocks in one file and add the imports: `std::future::Future`, `std::pin::Pin`, `std::sync::mpsc::{Receiver, Sender, channel}`, `std::sync::{Arc, Mutex}`, `std::task::{Context, Poll, Wake, Waker}`, `std::thread` and `std::time::{Duration, Instant}`.
