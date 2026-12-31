import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import { doors } from './lib/api';
import { came, sessions, visitor } from './lib/session';
import type { Site } from './lib/types';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    site?: Site;
    /** What can be seen without a password, or with the one from the slip. */
    open?: 'door' | 'password';
  }
}

const Shell = () => import('./ui/Shell.vue');
const Door = () => import('./pages/Door.vue');
const Password = () => import('./pages/Password.vue');

/** One of the three websites. They share a server, but nobody gets from one into the other. */
function site(name: Site, inside: RouteRecordRaw[], alone: RouteRecordRaw[] = []): RouteRecordRaw[] {
  const own = (route: RouteRecordRaw) => ({ ...route, meta: { ...route.meta, site: name } }) as RouteRecordRaw;
  return [
    { path: `/${name}/enter`, component: Door, meta: { title: 'Sign in', site: name, open: 'door' } },
    ...alone.map((route) => own({ ...route, path: `/${name}/${route.path}` } as RouteRecordRaw)),
    {
      path: `/${name}`,
      component: Shell,
      meta: { site: name },
      children: [
        ...inside.map(own),
        { path: 'password', component: Password, meta: { title: 'Your password', site: name, open: 'password' } },
      ],
    },
  ];
}

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? {} : { top: 0 }),
  routes: [
    { path: '/', component: () => import('./pages/Start.vue') },
    { path: '/practice/:key?', component: () => import('./pages/Practice.vue'), meta: { title: 'A school to try out' } },
    { path: '/check', component: () => import('./pages/Check.vue'), meta: { title: 'Check a certificate' } },
    ...site(
      'learn',
      [
        { path: '', component: () => import('./pages/learn/Today.vue'), meta: { title: 'Today' } },
        { path: 'courses/:id', component: () => import('./pages/learn/Course.vue'), meta: { title: 'Course' } },
        { path: 'lessons/:id', component: () => import('./pages/learn/Lesson.vue'), meta: { title: 'Lesson' } },
        { path: 'review', component: () => import('./pages/learn/Review.vue'), meta: { title: 'Review' } },
        { path: 'certificates', component: () => import('./pages/learn/Certificates.vue'), meta: { title: 'Certificates' } },
      ],
      [
        { path: 'classes/:id', component: () => import('./pages/learn/Class.vue'), meta: { title: 'Class' } },
        { path: 'classes/:id/notes', component: () => import('./pages/Notes.vue'), meta: { title: 'Notes' } },
        { path: 'tests/:id', component: () => import('./pages/learn/Test.vue'), meta: { title: 'Test' } },
        {
          path: 'certificates/:number',
          component: () => import('./pages/learn/Certificate.vue'),
          meta: { title: 'Certificate' },
        },
      ],
    ),
    ...site(
      'teach',
      [
        { path: '', component: () => import('./pages/teach/Today.vue'), meta: { title: 'Today' } },
        { path: 'courses/:id', component: () => import('./pages/teach/Course.vue'), meta: { title: 'Course' } },
      ],
      [
        { path: 'classes/:id', component: () => import('./pages/teach/Class.vue'), meta: { title: 'Class' } },
        { path: 'classes/:id/notes', component: () => import('./pages/Notes.vue'), meta: { title: 'Notes' } },
      ],
    ),
    ...site('office', [
      { path: '', component: () => import('./pages/office/Today.vue'), meta: { title: 'Office' } },
      { path: 'people', component: () => import('./pages/office/People.vue'), meta: { title: 'People' } },
      { path: 'courses', component: () => import('./pages/office/Courses.vue'), meta: { title: 'Courses' } },
      { path: 'week', component: () => import('./pages/office/Week.vue'), meta: { title: 'Timetable' } },
      { path: 'certificates', component: () => import('./pages/office/Certificates.vue'), meta: { title: 'Certificates' } },
    ]),
    { path: '/:rest(.*)*', component: () => import('./pages/Missing.vue'), meta: { title: 'Not here' } },
  ],
});

router.beforeEach(async (to) => {
  const { site, open } = to.meta;
  if (!site) return true;
  const session = await visitor(site);
  if (open === 'door') return session ? `/${site}` : true;
  if (!session) return { path: `/${site}/enter`, query: to.path === `/${site}` ? {} : { to: to.fullPath } };
  // The password from the slip opens the door once, and then everybody chooses their own.
  return session.me.fresh && open !== 'password' ? `/${site}/password` : true;
});
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} | Sabbura` : 'Sabbura: come in late and miss nothing';
});

doors.closed = (site, status) => {
  if (status === 401) came(site, null);
  else if (!sessions[site]?.me.fresh) return;
  void router.push({ path: status === 401 ? `/${site}/enter` : `/${site}/password` });
};
