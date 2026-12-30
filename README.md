# A cat behind a black hole

[![Live demo](https://img.shields.io/badge/Live%20demo-2EA44F)](https://safasalam.github.io/black-hole/)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![WebGL](https://img.shields.io/badge/WebGL-990000?logo=webgl&logoColor=white)

A black hole that bends light live in your browser. Drag a cat behind it, or your own photo, and watch the face stretch, split in two and wrap into a ring.

**[Try it with your own photo](https://safasalam.github.io/black-hole/)**

![A cat's face bent into a ring around a glowing black hole](images/preview.jpg)

This is day 2 of learning computer graphics from scratch, by philsafa. The cat is the one [drawn with straight lines on day 1](https://github.com/SafaSalam/tiny-graphics-engine).

## What you can do

- **Drag** the cat around, or use your own photo. It never leaves your device.
- **Turn gravity down** to see where everything really is.
- **Aim a single ray** of light and see whether it escapes, on the "See how light bends" page.

## How it works

There is no 3D model and no video effect. The picture comes from working out where light goes.

1. **Follow light backwards.** For every pixel, send a ray out of your eye and see what it hits. This is ray tracing, which films and modern games use for realistic light.
2. **Bend it.** Near a black hole, light doesn't go straight. So move the ray a little, turn it a little, and repeat, up to 320 times per pixel.
3. **See what it hits.** The gas disc, the cat, the stars, or the hole itself. If it falls in, the pixel stays black.

That's all it takes. Nobody draws the ring. It appears because light from the cat can reach you around every side of the hole at once. Astronomers call it an Einstein ring, and telescopes have photographed real ones.

The arch above the hole is the back of the disc. Its light is bent over the top, so you can see behind the hole.

The graphics card runs [shader.js](src/shader.js) for all the pixels. [light.js](src/light.js) is the same sum for one ray, in plain JavaScript, and it's the best place to start reading.

## What's real and what isn't

- **Real:** the path of the light, using the equation for a black hole that isn't spinning. The tests check it against Einstein's prediction for light passing far away, and against the distance at which light can no longer escape. The disc being brighter on one side is real too, because that gas is moving towards you.
- **Made to look good:** the disc's swirls and exact colours, the stars, the glow, and a cat the size of a black hole.

Black holes have been drawn in browsers before. The bending equation is a well-known one, and this is my version of it.

## Run it

There is nothing to install. You need Python for the local server and Node 22 or newer for the tests.

```bash
npm start
```

Then open http://localhost:8000. The picture gets less sharp by itself if your graphics card can't keep up.

```bash
npm test
```

The original cat photo is Chelsea, by Stefan van der Walt, released under CC0.

## The series

Learning computer graphics from scratch, by philsafa.

| Day | Project |
| --- | --- |
| 1 | [Tiny graphics engine](https://github.com/SafaSalam/tiny-graphics-engine): a photo rebuilt from straight lines |
| 2 | [A cat behind a black hole](https://github.com/SafaSalam/black-hole): light bent live in the browser |
| 3 | [This cat is one flat photo](https://github.com/SafaSalam/cat-3d): a 3D engine in plain JavaScript |
| 3 | [Eau de chat](https://github.com/SafaSalam/eau-de-chat): why glass looks like glass |
| 4 | [Tree from code](https://github.com/SafaSalam/tree-from-code): a tree grown to match a photo |
