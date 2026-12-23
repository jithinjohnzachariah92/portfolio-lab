import assert from 'node:assert/strict';
import { test } from 'node:test';
import raw from './content.json';
import {
  heroAt,
  labProjects,
  parseContent,
  scopes,
  skills,
  stations,
  yearsSince,
} from './content';

const { profile, heroStats } = heroAt(new Date('2026-12-23T00:00:00Z'));

/**
 * Guards for what may appear on a public page. These enforce the honesty/public-safety rules in
 * libs/portfolio/README.md in code, so a later content edit cannot quietly break them.
 * Run: npx tsx --test libs/portfolio/ui/src/content/content.test.ts
 */

const publicText = JSON.stringify({
  profile,
  heroStats,
  stations,
  labProjects,
  skills,
});

test('no private or sensitive material appears in public content', () => {
  const forbidden: ReadonlyArray<readonly [string, RegExp]> = [
    [
      'immigration / sponsorship',
      /\b(visa|sponsor\w*|skilled worker|right to work)\b/i,
    ],
    ['salary or compensation', /\b(salary|compensation|£\s?\d|per year)\b/i],
    ['notice period', /notice period/i],
    ['phone number', /\b0?7\d{3}\s?\d{6}\b/],
    ['email address', /[\w.+-]+@[\w-]+\.[\w.]+/],
    ['internal experiment/feature names', /profile builder|complete profile/i],
    ['internal revenue projections', /gross revenue|per opt-in/i],
    ['incident ticket or severity detail', /sev-?\d|cross-user|ticket/i],
    [
      'private repository or team identifiers',
      /digitalinnovation|backstage|tn-pay|pwm-ui/i,
    ],
  ];
  for (const [label, pattern] of forbidden) {
    assert.ok(
      !pattern.test(publicText),
      `public content must not contain ${label}`,
    );
  }
});

test('employer business metrics stay withheld until explicitly approved', () => {
  const withheld = [/5\.79/, /9\.78/, /18\.5\s?%/, /25M/, /1M app downloads/i];
  for (const pattern of withheld) {
    assert.ok(!pattern.test(publicText), `withheld metric present: ${pattern}`);
  }
});

test('station ids are unique and every station has a summary', () => {
  const ids = stations.map((station) => station.id);
  assert.equal(new Set(ids).size, ids.length, 'station ids must be unique');
  for (const station of stations) {
    assert.ok(
      station.summary.trim().length > 0,
      `${station.id} needs a summary`,
    );
  }
});

test('every metric has a value and a non-empty label', () => {
  const metrics = [
    ...heroStats,
    ...stations.flatMap((station) => station.metrics ?? []),
  ];
  for (const metric of metrics) {
    assert.ok(
      metric.value.trim() && metric.label.trim(),
      'metric needs value and label',
    );
  }
});

test('measured results that need a qualifier carry it', () => {
  const metrics = stations.flatMap((station) => station.metrics ?? []);
  for (const metric of metrics.filter((m) => /%/.test(m.value))) {
    assert.match(
      metric.label,
      /reported/i,
      `"${metric.value}" must be labelled as reported`,
    );
  }
});

test('the hero does not claim Next.js or retail for the whole career', () => {
  assert.doesNotMatch(profile.subline, /shipping .* for retail/i);
});

test('the journey moves from London to India exactly once, latest first', () => {
  const settings = stations.map((station) => station.setting);
  const switches = settings.filter(
    (setting, i) => i > 0 && setting !== settings[i - 1],
  ).length;
  assert.equal(settings[0], 'london');
  assert.equal(settings[settings.length - 1], 'india');
  assert.equal(switches, 1, 'backdrop should change once: London to India');
  for (const station of stations) {
    assert.ok(
      station.where.trim().length > 0,
      `${station.id} needs a location label`,
    );
  }
});

test('the Kochi chapter is the 2018–22 station and the London chapters begin in 2022', () => {
  const kochi = stations.find((station) => station.where.startsWith('Kochi'));
  const oldestLondon = stations.findLast(
    (station) => station.setting === 'london',
  );
  assert.equal(kochi?.year, '2018–22');
  assert.equal(oldestLondon?.year, '2022');
  assert.equal(stations[0].id, 'preferences', 'latest work comes first');
});

test('every station location is on the allow-list and agrees with its backdrop', () => {
  const allowed: Record<string, string> = {
    saintgits: 'Kerala, India',
    cerebtec: 'India',
    'pay-with-me': 'Kochi, India',
    london: 'London, UK',
    'profile-speed': 'London, UK',
    'campaign-toolkit': 'London, UK',
    rendering: 'London, UK',
    incident: 'London, UK',
    optin: 'London, UK',
    preferences: 'London, UK',
  };
  assert.deepEqual(
    stations.map((station) => station.id).sort(),
    Object.keys(allowed).sort(),
    'a new or removed station needs its location reviewed here',
  );
  for (const station of stations) {
    assert.equal(station.where, allowed[station.id], station.id);
    assert.equal(
      station.setting === 'london',
      station.where.includes('London'),
      `${station.id}: backdrop and location disagree`,
    );
  }
  const kochi = stations.filter((station) => station.where.includes('Kochi'));
  assert.deepEqual(
    kochi.map((station) => station.id),
    ['pay-with-me'],
  );
});

test('a station place label never names a city that its location contradicts', () => {
  for (const station of stations) {
    for (const city of ['Kochi', 'London']) {
      if (station.place.includes(city)) {
        assert.ok(
          station.where.includes(city),
          `${station.id}: place mentions ${city} but where is ${station.where}`,
        );
      }
    }
  }
});

test('scope labels describe reach and never claim platform ownership', () => {
  for (const station of stations) {
    assert.ok(
      (scopes as readonly string[]).includes(station.scope),
      `${station.id}: unknown scope ${station.scope}`,
    );
    assert.doesNotMatch(station.scope, /platform/i);
  }
});

test('the undated incident station does not imply a year', () => {
  const incident = stations.find((station) => station.id === 'incident');
  assert.doesNotMatch(incident?.year ?? '', /\d{4}/);
});

test('stations that carry unreleased work or an unverified claim are not on the page', () => {
  const ids = stations.map((station) => station.id);
  assert.ok(!ids.includes('next-experiment'), 'unreleased experiment');
  assert.ok(
    !ids.includes('award'),
    'award lives in the footer, not the journey',
  );
  assert.match(profile.recognition, /March 2024/);
});

test('dated stations run latest first', () => {
  const years = stations
    .map((station) => /^\d{4}/.exec(station.year)?.[0])
    .filter((year): year is string => year !== undefined)
    .map(Number);
  assert.deepEqual(
    years,
    [...years].sort((a, b) => b - a),
    'a later station must not be newer than an earlier one',
  );
});

test('server-side profile retrieval is dated 2025', () => {
  const profileSpeed = stations.find((s) => s.id === 'profile-speed');
  assert.equal(profileSpeed?.year, '2025');
});

/* ---- the JSON loader rejects bad data with a message that names the field ---- */

/** A copy of the content loose enough to break on purpose: any field may be changed or removed. */
type Draft = {
  careerStart: unknown;
  profile: Record<string, unknown>;
  stations: Record<string, unknown>[];
  skills: unknown;
};

const clone = () => JSON.parse(JSON.stringify(raw)) as Draft;

test('content.json parses and matches what the page exports', () => {
  const parsed = parseContent(raw);
  assert.equal(parsed.stations.length, stations.length);
  assert.equal(parsed.profile.name, profile.name);
});

test('the loader rejects an unknown scope, naming the field', () => {
  const bad = clone();
  bad.stations[2].scope = 'A platform';
  assert.throws(() => parseContent(bad), /stations\[2\]\.scope must be one of/);
});

test('the loader rejects an unknown backdrop or accent colour', () => {
  const badSetting = clone();
  badSetting.stations[0].setting = 'paris';
  assert.throws(() => parseContent(badSetting), /stations\[0\]\.setting/);
  const badColor = clone();
  badColor.stations[1].color = 'pink';
  assert.throws(() => parseContent(badColor), /stations\[1\]\.color/);
});

test('the loader rejects missing or empty required text', () => {
  const missing = clone();
  delete missing.stations[3].summary;
  assert.throws(() => parseContent(missing), /stations\[3\]\.summary/);
  const empty = clone();
  empty.profile.tagline = '  ';
  assert.throws(() => parseContent(empty), /profile\.tagline/);
  const notArray = clone();
  notArray.skills = 'TypeScript';
  assert.throws(() => parseContent(notArray), /skills must be an array/);
});

test('the loader rejects a misspelt field instead of silently dropping it', () => {
  const typo = clone();
  typo.stations[0].notes = 'a caveat that would vanish';
  assert.throws(
    () => parseContent(typo),
    /stations\[0\]\.notes is not a known field/,
  );
});

test('the loader rejects an empty journey', () => {
  const empty = clone();
  empty.stations = [];
  assert.throws(() => parseContent(empty), /stations must not be empty/);
});

test('years of experience follow the date, changing on the start month', () => {
  const at = (iso: string) => yearsSince('2015-01', new Date(iso));
  assert.equal(at('2026-12-31T23:59:59Z'), 11);
  assert.equal(at('2027-01-01T00:00:00Z'), 12);
  assert.equal(yearsSince('2015-06', new Date('2027-05-31T00:00:00Z')), 11);
  assert.equal(yearsSince('2015-06', new Date('2027-06-01T00:00:00Z')), 12);
});

test('the hero shows the current years, with no placeholder left on the page', () => {
  const next = heroAt(new Date('2027-01-01T00:00:00Z'));
  assert.equal(heroStats[0].value, '11+');
  assert.equal(next.heroStats[0].value, '12+');
  assert.match(profile.subline, /^11\+ years in software/);
  assert.match(next.profile.subline, /^12\+ years in software/);
  assert.ok(!publicText.includes('{years}'));
});

test('the loader rejects a career start that is not a year and month', () => {
  const bad = clone();
  bad.careerStart = '2015';
  assert.throws(
    () => parseContent(bad),
    /careerStart must be a year and month/,
  );
});
