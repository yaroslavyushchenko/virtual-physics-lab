import { Component } from '@angular/core';

/** Gradients, textures and filters shared by every instrument on the bench (referenced by id). */
@Component({
  selector: 'defs[labDefs]',
  template: `
    <svg:linearGradient id="lab-bakelite" x1="0" y1="0" x2="0" y2="1">
      <svg:stop offset="0" stop-color="#3b302a" />
      <svg:stop offset="0.5" stop-color="#241d19" />
      <svg:stop offset="1" stop-color="#171210" />
    </svg:linearGradient>
    <svg:linearGradient id="lab-wood" x1="0" y1="0" x2="0" y2="1">
      <svg:stop offset="0" stop-color="#b9824a" />
      <svg:stop offset="0.55" stop-color="#9a6535" />
      <svg:stop offset="1" stop-color="#7a4d27" />
    </svg:linearGradient>
    <svg:pattern id="lab-grain" width="160" height="24" patternUnits="userSpaceOnUse">
      <svg:path d="M0 5 Q40 2 80 6 T160 5" fill="none" stroke="#5a3416" stroke-opacity="0.25" stroke-width="1" />
      <svg:path d="M0 13 Q50 16 90 12 T160 14" fill="none" stroke="#5a3416" stroke-opacity="0.18" stroke-width="1.4" />
      <svg:path d="M0 20 Q30 18 70 21 T160 19" fill="none" stroke="#f0c48c" stroke-opacity="0.15" stroke-width="1" />
    </svg:pattern>
    <svg:linearGradient id="lab-cell-body" x1="0" y1="0" x2="1" y2="0">
      <svg:stop offset="0" stop-color="#1f3b35" />
      <svg:stop offset="0.45" stop-color="#2f5a50" />
      <svg:stop offset="1" stop-color="#173029" />
    </svg:linearGradient>
    <svg:radialGradient id="lab-brass" cx="0.35" cy="0.3" r="0.8">
      <svg:stop offset="0" stop-color="#fff1b8" />
      <svg:stop offset="0.45" stop-color="#d9a93f" />
      <svg:stop offset="1" stop-color="#7d5a14" />
    </svg:radialGradient>
    <svg:radialGradient id="lab-brass-inner" cx="0.6" cy="0.65" r="0.8">
      <svg:stop offset="0" stop-color="#f5d27a" />
      <svg:stop offset="1" stop-color="#9a7020" />
    </svg:radialGradient>
    <svg:linearGradient id="lab-metal" x1="0" y1="0" x2="0" y2="1">
      <svg:stop offset="0" stop-color="#f5f5f4" />
      <svg:stop offset="0.5" stop-color="#a8a29e" />
      <svg:stop offset="1" stop-color="#57534e" />
    </svg:linearGradient>
    <svg:radialGradient id="lab-knob" cx="0.35" cy="0.3" r="0.9">
      <svg:stop offset="0" stop-color="#57534e" />
      <svg:stop offset="0.6" stop-color="#1c1917" />
      <svg:stop offset="1" stop-color="#0c0a09" />
    </svg:radialGradient>
    <svg:radialGradient id="lab-dial" cx="0.5" cy="0.35" r="0.85">
      <svg:stop offset="0" stop-color="#fbf7ec" />
      <svg:stop offset="1" stop-color="#e9dfc6" />
    </svg:radialGradient>
    <svg:linearGradient id="lab-mirror" x1="0" y1="0" x2="1" y2="0">
      <svg:stop offset="0" stop-color="#9ca3af" />
      <svg:stop offset="0.5" stop-color="#f3f4f6" />
      <svg:stop offset="1" stop-color="#9ca3af" />
    </svg:linearGradient>
    <svg:linearGradient id="lab-steel-rod" x1="0" y1="0" x2="1" y2="0">
      <svg:stop offset="0" stop-color="#57534e" />
      <svg:stop offset="0.35" stop-color="#e7e5e4" />
      <svg:stop offset="0.6" stop-color="#a8a29e" />
      <svg:stop offset="1" stop-color="#44403c" />
    </svg:linearGradient>
    <svg:linearGradient id="lab-bronze" x1="0" y1="0" x2="1" y2="0">
      <svg:stop offset="0" stop-color="#6b4518" />
      <svg:stop offset="0.35" stop-color="#e0b46a" />
      <svg:stop offset="0.65" stop-color="#b07a32" />
      <svg:stop offset="1" stop-color="#5a3a12" />
    </svg:linearGradient>
    <svg:linearGradient id="lab-glass" x1="0" y1="0" x2="0" y2="1">
      <svg:stop offset="0" stop-color="#ffffff" stop-opacity="0.45" />
      <svg:stop offset="1" stop-color="#ffffff" stop-opacity="0" />
    </svg:linearGradient>
    <svg:linearGradient id="lab-plate" x1="0" y1="0" x2="0" y2="1">
      <svg:stop offset="0" stop-color="#f6e7b4" />
      <svg:stop offset="1" stop-color="#c9ad62" />
    </svg:linearGradient>
    <svg:radialGradient id="lab-mercury" cx="0.35" cy="0.3" r="0.8">
      <svg:stop offset="0" stop-color="#ffffff" />
      <svg:stop offset="1" stop-color="#78716c" />
    </svg:radialGradient>
    <svg:filter id="lab-glow" x="-100%" y="-100%" width="300%" height="300%">
      <svg:feGaussianBlur stdDeviation="3" result="blur" />
      <svg:feMerge>
        <svg:feMergeNode in="blur" />
        <svg:feMergeNode in="SourceGraphic" />
      </svg:feMerge>
    </svg:filter>
    <svg:pattern id="lab-bench-texture" width="6" height="6" patternUnits="userSpaceOnUse">
      <svg:rect width="6" height="6" fill="#2f4a3f" />
      <svg:circle cx="1" cy="1" r="0.6" fill="#3a5a4c" />
      <svg:circle cx="4" cy="4" r="0.5" fill="#28423a" />
    </svg:pattern>
  `,
})
export class LabDefs {}
