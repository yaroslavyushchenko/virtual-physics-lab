# Principles

The rules every device, lab and screen in this project follows. When a change seems to need breaking
one of them, change the design instead, or change this document first, on purpose.

## 1. A device knows nothing about the lab

A device is a real instrument taken off a shelf: it can be put into any setup, so it describes only itself.

- Its texts, limits, scales, ranges, faults and port captions come from its own definition and parameters.
  It never names, assumes or checks what it is connected to, which lab it is in or what the student is
  supposed to do with it.
- A port is captioned by what it is on the device ("Вхід датчика", "Впускний штуцер", "До об’єкта"),
  never by what is plugged into it ("до колби", "від компресора"). Only the lab knows that; it says so
  with `portLabels` on the device entry, and the view shows the caption it is given.
- Its view draws its own case, scale and markings from the device's parameters; the same view works
  alone in the device catalogue.
- A device never imports another device or anything from `labs/`.

Test: the device works and reads sensibly alone in the catalogue, with every parameter at its default.

## 2. A lab is a scene configurator

A lab is data: which devices stand on the bench, their parameters (fixed or random), how they are joined
(wires, tubes, cables, mounts — each a domain of the engine), where they stand, what the student records
and how the answer is computed. A lab writes no physics and no device behaviour; when it needs behaviour
a device lacks, the device gets a parameter, and the lab sets it.

## 3. A simulator, not a solver

The app behaves like the real bench: instruments show what real ones would show, with their errors.
It never computes the student's result, never hands out exact readings and never hints at the answer;
the student reads, records and calculates on their own.

## 4. Misuse is the device's own behaviour

What happens when an instrument is mistreated is physics of that instrument, so it lives in the device:

- `faults` declares what can go wrong, with its own texts: a `warning` (over-scale, overload — harmless
  while it lasts) or `critical` (the device is damaged).
- `rules` decide when, from the device's own readings and parameters, and call `fault(code)`.
- A broken device sees `broken` in its context and decides how it behaves (an open coil, a shifted EMF).
  It stays out of service until the student replaces it with a fresh one of the same passport; the bench
  shows the warning, the damage and the replacement. Nothing is repaired behind the student's back:
  they replace the device themselves, and it breaks again until they remove the cause.

## 5. Code conventions

- Code comments in English, only where they explain something non-obvious (mostly physics).
- Everything the student sees is Ukrainian.
- One device per file, one instrument view per file.
