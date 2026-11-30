import * as migration_20261130_082050_initial from './20261130_082050_initial';

export const migrations = [
  {
    up: migration_20261130_082050_initial.up,
    down: migration_20261130_082050_initial.down,
    name: '20261130_082050_initial'
  },
];
