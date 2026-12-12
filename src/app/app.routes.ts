import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./ui/home-page/home-page').then((m) => m.HomePage) },
  { path: 'devices', loadComponent: () => import('./ui/devices-page/devices-page').then((m) => m.DevicesPage) },
  { path: 'labs/:id', loadComponent: () => import('./ui/lab-page/lab-page').then((m) => m.LabPage) },
  { path: '**', redirectTo: '' },
];
