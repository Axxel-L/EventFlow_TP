import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { scannerGuard } from './core/scanner.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./login/login').then((m) => m.Login),
    title: 'Connexion · EventFlow',
  },
  {
    path: 'aide',
    loadComponent: () => import('./help/help').then((m) => m.Help),
    title: 'Aide · EventFlow',
  },
  {
    path: 'events',
    loadComponent: () => import('./events/event-list').then((m) => m.EventList),
    canActivate: [authGuard],
    title: 'Concerts · EventFlow',
  },
  {
    path: 'controle',
    loadComponent: () => import('./checkin/checkin').then((m) => m.Checkin),
    canActivate: [authGuard, scannerGuard],
    title: 'Contrôle · EventFlow',
  },
  { path: '', pathMatch: 'full', redirectTo: 'events' },
  { path: '**', redirectTo: 'events' },
];
