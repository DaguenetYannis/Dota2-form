import { describe, expect, it } from 'vitest';
import generated from '@/../data/generated/heroes.json';

describe('Hero catalogue generation', () => {
  const heroes = generated.heroes;

  it('exports the full hero catalogue with 127 heroes', () => {
    expect(heroes).toHaveLength(127);
  });

  it('keeps canonical display names distinct from legacy asset slugs', () => {
    const mapping = new Map(heroes.map((hero) => [hero.id, hero.displayName]));

    expect(mapping.get('skeleton_king')).toBe('Wraith King');
    expect(mapping.get('furion')).toBe("Nature's Prophet");
    expect(mapping.get('nevermore')).toBe('Shadow Fiend');
    expect(mapping.get('obsidian_destroyer')).toBe('Outworld Destroyer');
    expect(mapping.get('zuus')).toBe('Zeus');
    expect(mapping.get('doom_bringer')).toBe('Doom');
    expect(mapping.get('magnataur')).toBe('Magnus');
    expect(mapping.get('rattletrap')).toBe('Clockwerk');
    expect(mapping.get('shredder')).toBe('Timbersaw');
    expect(mapping.get('wisp')).toBe('Io');
    expect(mapping.get('windrunner')).toBe('Windranger');
    expect(mapping.get('necrolyte')).toBe('Necrophos');
    expect(mapping.get('life_stealer')).toBe('Lifestealer');
    expect(mapping.get('queenofpain')).toBe('Queen of Pain');
    expect(mapping.get('vengefulspirit')).toBe('Vengeful Spirit');
  });

  it('wires every hero to local small, large, and full images', () => {
    const missingHeroes = heroes.filter(
      (hero) =>
        !hero.imageSmallUrl || !hero.imageLargeUrl || !hero.imageFullUrl,
    );

    expect(missingHeroes).toHaveLength(0);
  });

  it('uses manifest-backed image names for newly added heroes', () => {
    const monkeyKing = heroes.find((hero) => hero.id === 'monkey_king');

    expect(monkeyKing?.imageSmallUrl).toBe(
      '/dota2heroes/59x33/monkey_king.png',
    );
    expect(monkeyKing?.imageLargeUrl).toBe(
      '/dota2heroes/205x115/monkey_king.png',
    );
    expect(monkeyKing?.imageFullUrl).toBe(
      '/dota2heroes/256x144/monkey_king.png',
    );
  });

  it('has no duplicate Dota IDs', () => {
    const seen = new Set<number>();
    for (const hero of heroes) {
      expect(seen.has(hero.dotaId)).toBe(false);
      seen.add(hero.dotaId);
    }
  });

  it('is sorted deterministically by dotaId', () => {
    const dotaIds = heroes.map((hero) => hero.dotaId);
    const sorted = [...dotaIds].sort((a, b) => a - b);
    expect(dotaIds).toEqual(sorted);
  });
});
