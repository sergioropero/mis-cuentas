const LOCK_WAIT_MS = 20000;

class BusyError extends Error {
  constructor() {
    super('El script está ocupado. Intenta de nuevo en un minuto.');
    this.name = 'BusyError';
  }
}

/** Only one execution writes at a time. */
class ScriptLock {
  constructor(lock) {
    this.lock = lock;
  }

  run(action) {
    if (!this.lock.tryLock(LOCK_WAIT_MS)) throw new BusyError();
    try {
      return action();
    } finally {
      this.lock.releaseLock();
    }
  }
}
