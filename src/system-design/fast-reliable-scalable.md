# Fast, Reliable, Scalable

What a system does is only half of what we ask of it. The other half is how well it does it: how fast, how reliably, and for how many people. Words like "fast" don't help much until there's a number or a precise meaning behind them, so this page is about giving them one.

I'm reading _Designing Data-Intensive Applications_ (2nd edition), by Martin Kleppmann and Chris Riccomini. This page goes with its chapter on nonfunctional requirements. The examples and drawings are my own.

## Fast

Two numbers get called "performance":

* **Response time** is how long one user waits, from sending a request to getting the answer.
* **Throughput** is how much work the system gets through, like requests per second.

Response time isn't one number, because the same request can take a different time on every try. It's a distribution.

<div class="scene" data-scene="percentiles">

Take 100 requests and sort them from the fastest to the slowest. The median (p50) is the 50th: half of the requests were at least that fast. p95 and p99 are the 95th and the 99th, and describe the unlucky users. The average is pulled up by a few very slow requests, and doesn't tell how many people waited that long.

</div>

### The slow ones spread

It's tempting to ignore the slowest 1%. But a page is rarely built from a single request.

<div class="scene" data-scene="tail">

A page that makes several calls at once is ready when the last one is back. If each call is slow 1% of the time, independently of the others, the chance of a slow page grows with the number of calls:

| Calls per page | Slow pages |
|----------------|------------|
| 1              | 1%         |
| 10             | 10%        |
| 50             | 39%        |
| 100            | 63%        |

</div>

### Waiting in line

Response time and throughput are tied together by queues.

<div class="scene" data-scene="queue">

A worker does one thing at a time, so requests that arrive together wait for each other. With one worker, random arrivals and jobs of random length, the average response time is the time the work takes divided by the share of time the worker is idle:

| Load | Response time, compared with an idle server |
|------|------|
| 50%  | 2×   |
| 80%  | 5×   |
| 90%  | 10×  |
| 95%  | 20×  |

</div>

The exact curve depends on the system, but the shape is the same: flat for a long time, then a wall.

## Reliable

A reliable system keeps working when something goes wrong. Two words that sound alike make that precise:

* A **fault** is one part that stops doing its job.
* A **failure** is the whole system no longer doing what the user needs.

<div class="scene" data-scene="fault">

Three machines hold the same data. If one dies, that's a fault, and another can answer, so the user doesn't notice. If a bug they all share takes down all three, nobody answers, and that's a failure. Redundancy protects against independent faults, not against shared ones.

</div>

## Scalable

"Is it scalable?" has no answer by itself. The useful question is: if the load grows in this particular way, what do we do? That starts with describing the load, and the detail that matters isn't always the obvious one.

<div class="scene" data-scene="fanout">

A podcast app shows each listener the new episodes of the shows they follow. There are two ways to do it:

|                  | Publishing an episode    | Opening the app            |
|------------------|--------------------------|----------------------------|
| Gather on read   | one write                | one read per show followed |
| Deliver on write | one write per follower   | one read                   |

Delivering early makes opening the app cheap, until a show has millions of followers. A mix handles that: deliver the small shows early, and fetch the huge ones when somebody looks.

</div>

The number of episodes published per day says little here. What decides the design is how many followers a show has, and how often people look.
