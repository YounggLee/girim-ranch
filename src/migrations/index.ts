import * as migration_20261130_035018_initial from './20261130_035018_initial';

export const migrations = [
  {
    up: migration_20261130_035018_initial.up,
    down: migration_20261130_035018_initial.down,
    name: '20261130_035018_initial'
  },
];
