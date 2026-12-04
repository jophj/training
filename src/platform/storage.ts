export interface StorageStatus {
  persisted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
}

/** Best-effort request for non-evictable storage. Never throws; null when the API is absent. */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return null;
    }
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function getStorageStatus(): Promise<StorageStatus> {
  const status: StorageStatus = { persisted: null, usageBytes: null, quotaBytes: null };
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return status;
  }
  try {
    if (navigator.storage.persisted) {
      status.persisted = await navigator.storage.persisted();
    }
  } catch {
    status.persisted = null;
  }
  try {
    if (navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      status.usageBytes = estimate.usage ?? null;
      status.quotaBytes = estimate.quota ?? null;
    }
  } catch {
    status.usageBytes = null;
    status.quotaBytes = null;
  }
  return status;
}
