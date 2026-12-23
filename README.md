# learn

Source for [learn.lorenzo.sh](https://learn.lorenzo.sh) — a log of things I have taught myself, written up as an [mdBook](https://rust-lang.github.io/mdBook/).

## Drawings

A chapter is plain Markdown. To put a drawing in one, wrap the text it stands for:

```html
<div class="scene" data-scene="vec">

The code, diagram or paragraph the drawing explains. It stays in the page:
readers without JavaScript and printed copies get it, and everybody else can
open it under the drawing.

</div>
```

`data-scene` names a file in `src/scenes/`. It exports the steps, each with a
sentence, and a `draw` function that paints any moment between them. `kit.js`
has the parts they share: cells, frames, arrows, the strip of memory. `stage.js`
does the scrolling, the buttons and the keys.

The deploy runs `stamp-scenes.sh`, which serves the drawings from a folder named
after their contents, so a browser never mixes an old `kit.js` with a new drawing.

The colours always mean the same thing: blue is the stack, orange the heap,
yellow static data, lilac machine code, red a mistake. Between machines, green
is a request or a message on its way, and red is what is slow or broken.
