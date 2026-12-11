import type { Routes } from '@angular/router';
import { LABS } from './labs/lab-registry';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: `labs/${LABS[0]!.id}` },
  { path: 'labs/:id', loadComponent: () => import('./ui/lab-page/lab-page').then((m) => m.LabPage) },
  { path: '**', redirectTo: '' },
];
