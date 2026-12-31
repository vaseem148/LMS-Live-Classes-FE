// What the server says, see the routes in sabbura-api/server/src.

export type Site = 'learn' | 'teach' | 'office';

export interface Me {
  id: number;
  name: string;
  login: string;
  sign: string;
  /** The password is still the one from the slip. */
  fresh: boolean;
}
export interface Session {
  me: Me;
  /** A practice school has a key, which opens it on another device as well. */
  school: { name: string; practice: string | null };
}
export interface Doors {
  school: string;
  accounts: Record<Site, string> | null;
  password: string | null;
}

/** A class in a list. Times are seconds since 1970, but `began` and `ended` are milliseconds. */
export interface ClassCard {
  id: number;
  course: number;
  slug: string;
  in: string;
  title: string;
  teacher: string | null;
  starts: number;
  minutes: number;
  began: number | null;
  ended: number | null;
  state: 'planned' | 'on' | 'over';
  prepared: boolean;
  again: boolean;
  most: number;
  here: number;
  heard: number | null;
  lesson: number | null;
  long: number;
}
export interface Progress {
  lessons: number;
  done: number;
  classes: number;
  heard: number;
  test: number | null;
  pass: number;
  need: number;
  way: number;
  ready: boolean;
  earned: boolean;
  certificate: string | null;
  minutes: number;
}

export type Kind = 'one' | 'many' | 'number' | 'word' | 'order' | 'pairs' | 'place';
export interface Given {
  pick?: number[];
  text?: string;
  at?: [number, number];
}
export interface Verdict {
  points: number;
  right: Given;
  why: string;
  days?: number;
}
export interface Question {
  id: number;
  kind: Kind;
  text: string;
  chart?: string;
  options?: string[];
  left?: string[];
  unit?: string;
  answer?: Verdict & { given: Given };
  /** What somebody has filled in during a test. */
  given?: Given | null;
}
export interface LessonRow {
  id: number;
  title: string;
  done: number | null;
  questions: number;
  right: number;
}
export interface Lesson {
  id: number;
  n: number;
  of: number;
  title: string;
  body: string;
  done: number | null;
  course: { id: number; slug: string; title: string };
  before: { id: number; title: string } | null;
  after: { id: number; title: string } | null;
  questions: Question[];
}

export interface CourseCard {
  id: number;
  slug: string;
  title: string;
  line: string;
  teacher: string | null;
  open: boolean;
  joined: number | null;
  progress?: Progress;
  next?: { id: number; n: number; title: string } | null;
}
export interface Course extends CourseCard {
  lessons: LessonRow[];
  test: { left: number; questions: number; minutes: number };
  learners: number;
  classes: ClassCard[];
}
export interface LearnHome {
  now: number;
  on: ClassCard[];
  next: ClassCard[];
  courses: CourseCard[];
  due: number;
  certificates: number;
}

export interface Card extends Question {
  slug: string;
  in: string;
  times: number;
}
export interface Review {
  cards: Card[];
  days: [day: number, count: number][];
  all: number;
}
export interface Test {
  id: number;
  course: number;
  slug: string;
  in: string;
  pass: number;
  began: number;
  until: number;
  ended: number | null;
  score: number | null;
  questions: Question[];
}
export interface CertificateRow {
  number: string;
  slug: string | null;
  name: string;
  title: string;
  at: number;
  score: number;
  minutes: number;
  code: string;
}

// ---- in a class -------------------------------------------------------------------------------------------------------------------------

export interface Learner {
  id: number;
  name: string;
  sign: string;
}
export interface Asked {
  at: number;
  id: number;
  name: string;
  text: string;
  done: boolean;
}
export interface Vote {
  at: number;
  since: number;
  text: string;
  options: string[];
  stage: 'first' | 'talk' | 'second' | 'shut';
  count: number;
  picked: number | null;
  again: boolean;
  right: number | null;
  tallies: number[][];
  partners: { name: string; sign: string; pick: number | null }[];
  said: { mine: boolean; name: string; text: string }[];
}
export interface View {
  here: number;
  people?: Learner[];
  hands: Learner[];
  word: Learner | null;
  asked: [n: number, asked: Asked][];
  vote: Vote | null;
  lost: number[];
  ended: number | null;
}
export interface Marks {
  most: number;
  votes: Vote[];
  asked: Asked[];
  lost: number[];
}
export interface ClassPage extends ClassCard {
  marks?: Marks;
  seconds?: [from: number, to: number][];
}

// ---- for teachers -----------------------------------------------------------------------------------------------------------------------

export interface What {
  kind: Kind;
  text: string;
  why: string;
  [field: string]: unknown;
}
export interface TeachCourseCard {
  id: number;
  slug: string;
  title: string;
  line: string;
  open: boolean;
  lessons: number;
  questions: number;
  learners: number;
  way: number;
  finished: number;
}
export interface TeachHome {
  now: number;
  on: ClassCard[];
  next: ClassCard[];
  past: ClassCard[];
  courses: TeachCourseCard[];
}
/** With what the first answers of everybody were. The last three are missing until somebody has answered. */
export type EditQuestion = What & { id: number; answers?: number; share?: number; picks?: number[] };
export interface EditLesson {
  id: number;
  title: string;
  body: string;
  done: number;
  questions: EditQuestion[];
}
export interface LearnerRow {
  id: number;
  name: string;
  sign: string;
  seen: number | null;
  since: number;
  right: number | null;
  way: number;
  done: number;
  heard: (number | null)[];
  test: number | null;
  certificate: string | null;
}
export interface TeachCourse extends Omit<TeachCourseCard, 'lessons' | 'questions' | 'learners'> {
  pass: number;
  heard: number;
  lessons: EditLesson[];
  final: EditQuestion[];
  learners: LearnerRow[];
  classes: ClassCard[];
}
export interface Report extends ClassCard {
  learners: number;
  register: { id: number; name: string; sign: string; heard: number; live: number }[];
  curve: number[];
  marks: Marks;
}

// ---- for the office ---------------------------------------------------------------------------------------------------------------------

/** A class at the same time, which has the same teacher or some of the same learners. */
export interface Clash {
  what: 'teacher' | 'learners';
  count: number;
  class: number;
  title: string;
  in: string;
  slug: string;
  teacher: string | null;
  starts: number;
  minutes: number;
}
/** Two classes that cannot both be right. */
export interface ClashPair {
  one: { class: number; title: string; in: string; slug: string; starts: number } | null;
  other: Clash;
}
export interface OfficeHome {
  now: number;
  numbers: { learners: number; active: number; teachers: number; certificates: number; classes: number };
  away: { id: number; name: string; sign: string; seen: number }[];
  clashes: ClashPair[];
  alone: { id: number; title: string }[];
  on: ClassCard[];
  next: ClassCard[];
  days: [ago: number, count: number][];
}
export interface PersonRow {
  id: number;
  site: 'learn' | 'teach';
  login: string;
  name: string;
  sign: string;
  open: boolean;
  fresh: boolean;
  seen: number | null;
  made: number;
  courses: number[];
  certificates: number;
}
export interface PersonPage extends Omit<PersonRow, 'courses' | 'certificates' | 'seen' | 'made'> {
  courses: { id: number; slug: string; title: string; since: number; progress: Progress }[];
  past: { at: number; what: 'answers' | 'test' | 'certificate' | 'class'; count: number; title: string }[];
}
export interface OfficeCourse {
  id: number;
  slug: string;
  title: string;
  line: string;
  teacher: number | null;
  teacherName: string | null;
  open: boolean;
  pass: number;
  heard: number;
  learners: number;
  lessons: number;
  questions: number;
  certificates: number;
  titles: { id: number; title: string }[];
}
export interface OfficeCertificate {
  number: string;
  slug: string | null;
  name: string;
  title: string;
  at: number;
  score: number;
  minutes: number;
  code: string;
  back: number | null;
  why: string | null;
  person: number | null;
}

export interface Slip {
  id: number;
  name: string;
  login: string;
  password: string;
  sign: string;
}

// ---- for everybody ----------------------------------------------------------------------------------------------------------------------

export interface FrontClass {
  script: string;
  title: string;
  long: number;
  began: number;
  slug: string;
  in: string;
  teacher: string;
}
export interface Front {
  now: number;
  school: string;
  on: FrontClass[];
  courses: { slug: string; title: string; line: string; lessons: number; questions: number; teacher: string }[];
  /** The public key of the school, with which everybody can check what it has signed. */
  key: number[];
  sample: { code: string };
}
