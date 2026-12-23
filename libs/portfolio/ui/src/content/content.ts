/**
 * Typed loader for the page content. The words and figures live in `content.json`; this file owns
 * the types and the checks, so the data can be edited without touching code and a mistake in it
 * fails the build with a message that names the exact field.
 *
 * Derived from jzVerse/Career Progression (career context, 17–22 Dec 2026).
 * Public-safe only: no immigration status, salary, notice period, phone number,
 * internal project/experiment names or internal revenue projections.
 * Figures are self-reported (not independently audited) and say so on the page.
 * Employer business metrics (experiment results, campaign scale) are WITHHELD until the
 * owner has confirmed they may be published — see README "Withheld content".
 * Guarded by content.test.ts.
 *
 * Notes that JSON cannot carry as comments:
 * - `stations` is in display order: latest first, oldest last (CV order). The journey, backdrop
 *   and HUD all follow it.
 * - `where` is where I was based at the time, not necessarily where the employer or client is.
 * - The `incident` station is undated in the vault, so its `year` is not a year and its position
 *   implies no date.
 */
import raw from './content.json';

export type Metric = { readonly value: string; readonly label: string };

/**
 * How far the work reached (reach, never ownership). Deliberately has no "platform" label: the
 * vault warns against implying platform ownership, and a test keeps that word out.
 */
export const scopes = [
  'Foundations',
  'An app',
  'A team',
  'A product area',
  'An initiative',
] as const;
export type Scope = (typeof scopes)[number];

export const colors = ['coral', 'sun', 'mint', 'sky', 'violet'] as const;
export type Color = (typeof colors)[number];

export const settings = ['india', 'london'] as const;
export type Setting = (typeof settings)[number];

export type Station = {
  readonly id: string;
  readonly year: string;
  readonly place: string;
  readonly title: string;
  /** How far the work reached; see `scopes`. */
  readonly scope: Scope;
  readonly summary: string;
  readonly metrics?: readonly Metric[];
  readonly note?: string;
  readonly color: Color;
  /** Which backdrop the journey shows while this station is in focus. */
  readonly setting: Setting;
  /** Short location label shown in the journey HUD. */
  readonly where: string;
};

export type Project = {
  readonly name: string;
  readonly blurb: string;
  readonly tags: readonly string[];
  readonly href?: string;
};

export type Profile = {
  readonly name: string;
  readonly firstName: string;
  readonly headline: string;
  readonly tagline: string;
  readonly subline: string;
  readonly location: string;
  readonly recognition: string;
  readonly links: {
    readonly github: string;
    readonly linkedin: string;
    readonly npm: string;
  };
};

export type Content = {
  /** First month in software, `YYYY-MM`. `{years}` in the hero text is counted from it. */
  readonly careerStart: string;
  readonly profile: Profile;
  readonly heroStats: readonly Metric[];
  readonly stations: readonly Station[];
  readonly labProjects: readonly Project[];
  readonly skills: readonly string[];
};

/* ---------------------------------------------------------------- validation */

const fail = (path: string, problem: string): never => {
  throw new Error(`content.json: ${path} ${problem}`);
};

const asRecord = (value: unknown, path: string): Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : fail(path, 'must be an object');

/**
 * An object with no keys beyond `keys`. A misspelt optional field would otherwise vanish silently,
 * and the `note` field is where a station's caveats live.
 */
const asRecordOf = (
  value: unknown,
  keys: readonly string[],
  path: string,
): Record<string, unknown> => {
  const record = asRecord(value, path);
  const unknownKey = Object.keys(record).find((key) => !keys.includes(key));
  return unknownKey === undefined
    ? record
    : fail(
        `${path}.${unknownKey}`,
        `is not a known field (${keys.join(', ')})`,
      );
};

const asArray = (value: unknown, path: string): readonly unknown[] =>
  Array.isArray(value) ? value : fail(path, 'must be an array');

const asString = (value: unknown, path: string): string =>
  typeof value === 'string' && value.trim().length > 0
    ? value
    : fail(path, 'must be a non-empty string');

const asOptionalString = (value: unknown, path: string): string | undefined =>
  value === undefined ? undefined : asString(value, path);

const asOneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  path: string,
): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fail(path, `must be one of: ${allowed.join(', ')}`);

const asYearMonth = (value: unknown, path: string): string => {
  const text = asString(value, path);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(text)
    ? text
    : fail(path, 'must be a year and month like 2015-01');
};

const parseMetric = (value: unknown, path: string): Metric => {
  const record = asRecordOf(value, ['value', 'label'], path);
  return {
    value: asString(record.value, `${path}.value`),
    label: asString(record.label, `${path}.label`),
  };
};

const parseStation = (value: unknown, path: string): Station => {
  const record = asRecordOf(
    value,
    [
      'id',
      'year',
      'place',
      'title',
      'scope',
      'summary',
      'metrics',
      'note',
      'color',
      'setting',
      'where',
    ],
    path,
  );
  const metrics =
    record.metrics === undefined
      ? undefined
      : asArray(record.metrics, `${path}.metrics`).map((metric, i) =>
          parseMetric(metric, `${path}.metrics[${i}]`),
        );
  return {
    id: asString(record.id, `${path}.id`),
    year: asString(record.year, `${path}.year`),
    place: asString(record.place, `${path}.place`),
    title: asString(record.title, `${path}.title`),
    scope: asOneOf(record.scope, scopes, `${path}.scope`),
    summary: asString(record.summary, `${path}.summary`),
    ...(metrics ? { metrics } : {}),
    ...(record.note !== undefined
      ? { note: asString(record.note, `${path}.note`) }
      : {}),
    color: asOneOf(record.color, colors, `${path}.color`),
    setting: asOneOf(record.setting, settings, `${path}.setting`),
    where: asString(record.where, `${path}.where`),
  };
};

const parseProject = (value: unknown, path: string): Project => {
  const record = asRecordOf(value, ['name', 'blurb', 'tags', 'href'], path);
  const href = asOptionalString(record.href, `${path}.href`);
  return {
    name: asString(record.name, `${path}.name`),
    blurb: asString(record.blurb, `${path}.blurb`),
    tags: asArray(record.tags, `${path}.tags`).map((tag, i) =>
      asString(tag, `${path}.tags[${i}]`),
    ),
    ...(href ? { href } : {}),
  };
};

const parseProfile = (value: unknown, path: string): Profile => {
  const record = asRecordOf(
    value,
    [
      'name',
      'firstName',
      'headline',
      'tagline',
      'subline',
      'location',
      'recognition',
      'links',
    ],
    path,
  );
  const links = asRecordOf(
    record.links,
    ['github', 'linkedin', 'npm'],
    `${path}.links`,
  );
  return {
    name: asString(record.name, `${path}.name`),
    firstName: asString(record.firstName, `${path}.firstName`),
    headline: asString(record.headline, `${path}.headline`),
    tagline: asString(record.tagline, `${path}.tagline`),
    subline: asString(record.subline, `${path}.subline`),
    location: asString(record.location, `${path}.location`),
    recognition: asString(record.recognition, `${path}.recognition`),
    links: {
      github: asString(links.github, `${path}.links.github`),
      linkedin: asString(links.linkedin, `${path}.links.linkedin`),
      npm: asString(links.npm, `${path}.links.npm`),
    },
  };
};

/**
 * Turns untyped JSON into `Content`, or throws an error that names the offending field.
 * Exported so tests can prove that bad data is rejected.
 */
export const parseContent = (input: unknown): Content => {
  const root = asRecordOf(
    input,
    [
      'careerStart',
      'profile',
      'heroStats',
      'stations',
      'labProjects',
      'skills',
    ],
    'root',
  );
  const stationList = asArray(root.stations, 'stations');
  if (stationList.length === 0) fail('stations', 'must not be empty');
  return {
    careerStart: asYearMonth(root.careerStart, 'careerStart'),
    profile: parseProfile(root.profile, 'profile'),
    heroStats: asArray(root.heroStats, 'heroStats').map((stat, i) =>
      parseMetric(stat, `heroStats[${i}]`),
    ),
    stations: stationList.map((station, i) =>
      parseStation(station, `stations[${i}]`),
    ),
    labProjects: asArray(root.labProjects, 'labProjects').map((project, i) =>
      parseProject(project, `labProjects[${i}]`),
    ),
    skills: asArray(root.skills, 'skills').map((skill, i) =>
      asString(skill, `skills[${i}]`),
    ),
  };
};

/* ------------------------------------------------------------------- exports */

// Parsed once at module load: a bad edit fails `next build` (and the tests), never a visitor.
const content = parseContent(raw);

export const { stations, labProjects, skills } = content;

/** Whole years completed between a `YYYY-MM` month and `now` (UTC, so every server agrees). */
export const yearsSince = (start: string, now: Date): number => {
  const [year, month] = start.split('-').map(Number);
  const months =
    (now.getUTCFullYear() - year) * 12 + (now.getUTCMonth() + 1 - month);
  return Math.floor(months / 12);
};

/** The hero content as it reads on a given date, with `{years}` filled in. */
export const heroAt = (now: Date): Pick<Content, 'profile' | 'heroStats'> => {
  const years = String(yearsSince(content.careerStart, now));
  const fill = (text: string) => text.replaceAll('{years}', years);
  return {
    profile: { ...content.profile, subline: fill(content.profile.subline) },
    heroStats: content.heroStats.map((stat) => ({
      ...stat,
      value: fill(stat.value),
    })),
  };
};
