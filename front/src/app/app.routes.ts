import { Routes } from '@angular/router';
import { participantGuard } from './core/participant.guard';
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
    canActivate: [participantGuard],
    title: 'Concerts · EventFlow',
  },
  {
    path: 'statistiques',
    loadComponent: () => import('./stats/stats').then((m) => m.Stats),
    canActivate: [scannerGuard],
    title: 'Statistiques · EventFlow',
  },
  {
    path: 'controle',
    loadComponent: () => import('./checkin/checkin').then((m) => m.Checkin),
    canActivate: [scannerGuard],
    title: 'Contrôle · EventFlow',
  },
  { path: '', pathMatch: 'full', redirectTo: 'events' },
  { path: '**', redirectTo: 'events' },
];
