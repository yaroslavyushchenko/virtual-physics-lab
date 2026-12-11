# Catalyst → Angular

Angular ports of the Catalyst components (Tailwind Plus, React + Headless UI) used by this app.

- Tailwind classes are copied verbatim; file names mirror the Catalyst source.
- Headless UI used to set `data-hover`, `data-active`, `data-focus`, `data-checked`, `data-disabled`;
  here `CatHeadless` (`headless.ts`) and the components themselves set them.
- Focus trapping in dialogs comes from `@angular/cdk/a11y`.

License (Tailwind Plus): these ports are part of this application only. Do not publish them
separately (npm package, standalone repository, "Catalyst for Angular"). Port only what the app uses.
