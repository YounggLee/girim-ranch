import * as migration_20261130_074849_initial from './20261130_074849_initial';

export const migrations = [
  {
    up: migration_20261130_074849_initial.up,
    down: migration_20261130_074849_initial.down,
    name: '20261130_074849_initial'
  },
];
