/// <reference types="astro/client" />
declare namespace App {
  interface Locals {
    /** The signed-in team member on /staff and /admin pages (set by src/middleware.ts), otherwise null. */
    user: import('./lib/auth').Session['user'] | null;
    session: import('./lib/auth').Session['session'] | null;
  }
}
