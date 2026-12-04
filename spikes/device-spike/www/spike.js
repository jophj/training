// Plain JS, no bundler. window.Capacitor comes from vendor/capacitor.js.
const LocalNotifications = Capacitor.registerPlugin('LocalNotifications');
const KeepAwake = Capacitor.registerPlugin('KeepAwake');

const logEl = document.getElementById('log');
let nextId = 1;

function stamp() {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

function log(label, value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  logEl.textContent = `${stamp()} ${label}: ${text}\n${logEl.textContent}`;
}

async function run(label, fn) {
  try {
    log(label, await fn());
  } catch (e) {
    log(`${label} ERROR`, e && e.message ? e.message : String(e));
  }
}

function schedule(label, allowWhileIdle) {
  return run(label, async () => {
    const at = new Date(Date.now() + 60 * 1000);
    const id = nextId++;
    const res = await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: 'Spike',
          body: `${label} scheduled for ${at.toLocaleTimeString('en-GB', { hour12: false })}`,
          schedule: { at, allowWhileIdle },
        },
      ],
    });
    return `id ${id}, fires at ${at.toLocaleTimeString('en-GB', { hour12: false })}, ${JSON.stringify(res)}`;
  });
}

document.getElementById('perm').onclick = () =>
  run('requestPermissions', () => LocalNotifications.requestPermissions());
document.getElementById('exact-check').onclick = () =>
  run('checkExactNotificationSetting', () => LocalNotifications.checkExactNotificationSetting());
document.getElementById('exact-open').onclick = () =>
  run('changeExactNotificationSetting', () => LocalNotifications.changeExactNotificationSetting());
document.getElementById('sched-idle').onclick = () => schedule('schedule allowWhileIdle=true', true);
document.getElementById('sched-plain').onclick = () => schedule('schedule allowWhileIdle=false', false);
document.getElementById('awake-on').onclick = () => run('keepAwake', () => KeepAwake.keepAwake());
document.getElementById('awake-off').onclick = () => run('allowSleep', () => KeepAwake.allowSleep());
document.getElementById('awake-state').onclick = () => run('isKeptAwake', () => KeepAwake.isKeptAwake());

log('ready', `platform ${Capacitor.getPlatform()}`);
