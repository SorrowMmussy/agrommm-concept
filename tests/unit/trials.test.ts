import { describe, expect, it } from 'vitest';
import { cropIds } from '../../src/data/crops';
import { districts, districtById, LITHUANIA_BOUNDS } from '../../src/data/districts';
import { cropYields, trials } from '../../src/data/example-data';
import { roundCoord, withinBounds } from '../../src/lib/geo';
import { ALL_CROPS, boundsOf, cropFilterFrom, filterCounts, gainPct, latestPerCrop, matchesFilter } from '../../src/lib/trials';

describe('district centres', () => {
  it('lists the 55 centres of the 60 municipalities, each once', () => {
    expect(districts).toHaveLength(55);
    expect(new Set(districts.map((d) => d.id)).size).toBe(55);
    expect(new Set(districts.map((d) => d.name)).size).toBe(55);
  });
  it('uses ids that are safe in an address and in storage', () => {
    for (const district of districts) expect(district.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
  it('keeps every coordinate inside Lithuania and rounded to two decimals', () => {
    for (const district of districts) {
      expect(withinBounds(district.lat, district.lng, LITHUANIA_BOUNDS), district.name).toBe(true);
      expect(roundCoord(district.lat), district.name).toBe(district.lat);
      expect(roundCoord(district.lng), district.name).toBe(district.lng);
    }
  });
  it('is sorted the way a Lithuanian reader expects', () => {
    const names = districts.map((d) => d.name);
    expect(names).toEqual([...names].sort(new Intl.Collator('lt').compare));
  });
  it('finds a district by id, and only by a known id', () => {
    expect(districtById('alytus')?.name).toBe('Alytus');
    expect(districtById('atlantis')).toBeNull();
    expect(districtById('__proto__')).toBeNull();
    expect(districtById(7)).toBeNull();
  });
});

describe('rounding and bounds', () => {
  it('rounds a coordinate to two decimals', () => {
    expect(roundCoord(54.687157)).toBe(54.69);
    expect(roundCoord(25.279652)).toBe(25.28);
    expect(roundCoord(-0.004)).toBe(-0);
    expect(roundCoord(24)).toBe(24);
  });
  it('knows what is inside a box', () => {
    expect(withinBounds(55.2, 23.9, LITHUANIA_BOUNDS)).toBe(true);
    expect(withinBounds(52.5, 13.4, LITHUANIA_BOUNDS)).toBe(false);
    expect(withinBounds(Number.NaN, 23.9, LITHUANIA_BOUNDS)).toBe(false);
  });
});

describe('example trials', () => {
  it('have a pin inside Lithuania, rounded to two decimals', () => {
    for (const trial of trials) {
      expect(withinBounds(trial.lat, trial.lng, LITHUANIA_BOUNDS), trial.district.en).toBe(true);
      expect(roundCoord(trial.lat)).toBe(trial.lat);
      expect(roundCoord(trial.lng)).toBe(trial.lng);
    }
  });
  it('sit on a district centre from the list', () => {
    for (const trial of trials) {
      expect(districts.some((d) => d.lat === trial.lat && d.lng === trial.lng), trial.district.en).toBe(true);
    }
  });
  it('do not share a pin', () => {
    expect(new Set(trials.map((trial) => `${trial.lat},${trial.lng}`)).size).toBe(trials.length);
  });
  it('repeat the yields the crop pages show for that crop and season', () => {
    for (const trial of trials) {
      const season = cropYields[trial.crop].find((row) => row.season === String(trial.year));
      expect(season, `${trial.crop} ${trial.year}`).toBeDefined();
      expect({ control: trial.control, treated: trial.treated }).toEqual({ control: season!.control, treated: season!.treated });
    }
  });
  it('are listed newest first', () => {
    const years = trials.map((trial) => trial.year);
    expect(years).toEqual([...years].sort((a, b) => b - a));
  });
  it('cover every crop', () => {
    expect(new Set(trials.map((trial) => trial.crop))).toEqual(new Set(cropIds));
  });
});

describe('the crop filter', () => {
  it('accepts a known crop and falls back to all crops', () => {
    expect(cropFilterFrom('potato')).toBe('potato');
    expect(cropFilterFrom('all')).toBe(ALL_CROPS);
    expect(cropFilterFrom('"]<img src=x>')).toBe(ALL_CROPS);
    expect(cropFilterFrom(null)).toBe(ALL_CROPS);
  });
  it('shows the trials of one crop, or all of them', () => {
    expect(trials.filter((trial) => matchesFilter(trial, 'potato')).map((trial) => trial.district.en)).toEqual([
      'Tauragė district', 'Panevėžys district',
    ]);
    expect(trials.filter((trial) => matchesFilter(trial, ALL_CROPS))).toHaveLength(trials.length);
  });
  it('counts the trials behind each choice', () => {
    const counts = filterCounts(trials);
    expect(counts.all).toBe(trials.length);
    expect(cropIds.reduce((total, crop) => total + counts[crop], 0)).toBe(trials.length);
    expect(filterCounts([]).all).toBe(0);
  });
});

describe('figures from the trials', () => {
  it('works out the gain over the control strip in whole per cent', () => {
    expect(gainPct({ control: 6.8, treated: 7.7 })).toBe(13);
    expect(gainPct({ control: 28.4, treated: 33.9 })).toBe(19);
    expect(gainPct({ control: 0, treated: 5 })).toBe(0);
  });
  it('picks the newest trial of every crop, in the order of the crop list', () => {
    const latest = latestPerCrop(trials);
    expect(latest.map((trial) => trial.crop)).toEqual([...cropIds]);
    expect(latest.every((trial) => trial.year === 2025)).toBe(true);
    expect(latestPerCrop([])).toEqual([]);
  });
  it('finds the box around a set of pins', () => {
    expect(boundsOf([{ lat: 54.4, lng: 24.04 }, { lat: 56.32, lng: 22.33 }, { lat: 55.13, lng: 26.16 }])).toEqual([[54.4, 22.33], [56.32, 26.16]]);
    expect(boundsOf([])).toBeNull();
  });
});
