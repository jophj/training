import { monotonicFactory } from 'ulid';

// One module-level factory: ids created in the same millisecond still sort in creation order.
// Every user-created entity uses newId(); bundled exercises use `bundled:<sourceId>` ids.
const factory = monotonicFactory();

export function newId(): string {
  return factory();
}
