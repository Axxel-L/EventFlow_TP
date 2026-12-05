import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { EventList } from './events/event-list';
import { Help } from './help/help';
import { Login } from './login/login';

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Connexion · EventFlow' },
  { path: 'aide', component: Help, title: 'Aide · EventFlow' },
  {
    path: 'events',
    component: EventList,
    canActivate: [authGuard],
    title: 'Concerts · EventFlow',
  },
  { path: '', pathMatch: 'full', redirectTo: 'events' },
  { path: '**', redirectTo: 'events' },
];
