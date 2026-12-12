# Physics labs

Virtual physics lab works as an Angular SPA. Labs are described declaratively and assembled from
reusable devices; instruments are drawn in SVG. First lab: EMF measurement by the compensation method.

```bash
npm install
npm start          # http://localhost:4200
npm test           # Vitest
npm run build
```

Architecture and how to add labs/devices: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
The rules every device and lab follows (a device knows nothing about the lab): [docs/PRINCIPLES.md](docs/PRINCIPLES.md).

The UI uses components ported from Catalyst (Tailwind Plus, commercial license) in
`src/app/ui/catalyst`. They are part of this application only and must not be redistributed separately.
