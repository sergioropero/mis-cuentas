const TOKEN = { APP: 'TOKEN', NOTIFICATIONS: 'TOKEN_NOTIF' };
const WRONG_TOKEN = 'Token incorrecto';

/**
 * The Shortcuts automation on the phone sends Spanish field names. They are part of an automation that cannot
 * be updated from here, so this adapter keeps them working.
 */
const fromShortcuts = ({ accion, token, cuenta, titulo, texto }) =>
  accion === 'notificacion' ? { action: 'notification', token, app: cuenta, title: titulo, body: texto } : null;

/** Checks who is asking, runs one action and answers with the updated ledger. */
class ApiController {
  constructor({ tokens, lock, isReady, receiveNotification, syncEmails, commandHandlers, readLedger }) {
    Object.assign(this, { tokens, lock, isReady, receiveNotification, syncEmails, commandHandlers, readLedger });
  }

  handle(payload) {
    const request = fromShortcuts(payload) ?? payload;
    if (request.action === 'notification') return this.handleNotification(request);
    if (!this.hasToken(request, TOKEN.APP)) return ApiController.failure(WRONG_TOKEN, 'access');
    if (!this.isReady()) return ApiController.failure('Falta ejecutar migrate() en el script', 'access');
    if (request.action === 'sync') return { ok: true, sync: this.syncUnlessBusy(), data: this.readLedger() };
    if (request.action !== 'read') this.runCommand(request);
    return { ok: true, data: this.readLedger() };
  }

  /** The notification token can only add notifications, never read. */
  handleNotification(request) {
    if (!this.hasToken(request, TOKEN.NOTIFICATIONS)) return ApiController.failure(WRONG_TOKEN, 'access');
    return { ok: true, result: this.lock.run(() => this.receiveNotification(request)) };
  }

  /** Another execution is already reading the emails: what is saved is still worth sending. */
  syncUnlessBusy() {
    try {
      return this.syncEmails();
    } catch (error) {
      if (error instanceof BusyError) return null;
      throw error;
    }
  }

  runCommand(request) {
    ensure(Object.hasOwn(this.commandHandlers, request.action), 'Acción desconocida');
    this.lock.run(() => this.commandHandlers[request.action](request));
  }

  hasToken({ token }, name) {
    const expected = this.tokens.getProperty(name);
    return !!expected && token === expected;
  }

  /** `code` tells the app what to do: 'access' check the connection, 'busy' retry, 'rejected' show the reason. */
  static failure(error, code = 'rejected') {
    return { ok: false, error, code };
  }
}
