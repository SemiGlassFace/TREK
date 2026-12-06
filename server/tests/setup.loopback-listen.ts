// A test server that asks for an ephemeral port (`listen(0)`: supertest's
// `request(app)` does it for every call and reads `address()` right after, so
// the bind has to stay synchronous) lets the kernel pick the port. On macOS the
// pick can be a port another process already holds on a more specific address
// (an app listening on 127.0.0.1:N, or on the wildcard of the other family), and
// the client, which dials 127.0.0.1, then reaches that other program: a 404 from
// a route that exists, a 501, `socket hang up`, an empty body. Over a run with
// thousands of such servers that is a handful of failures, in files that differ
// from run to run, and two workers can be handed the same port the same way.
// So each worker takes its ports from a range of its own, below the OS's
// ephemeral range, checks once at start which of them are free on both the
// loopback and the wildcard address, and hands those out in turn.
import net from 'node:net';
import { beforeAll } from 'vitest';

const RANGE_START = 20000;
const RANGE_SIZE = 1000;
const CANDIDATES = 200;
const SLOTS = 40;

const original = net.Server.prototype.listen as (...a: unknown[]) => net.Server;

function canBind(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(false));
    probe.listen({ port, host, exclusive: true }, () => probe.close(() => resolve(true)));
  });
}

const slot = Number(process.env.VITEST_POOL_ID ?? process.env.VITEST_WORKER_ID ?? process.pid) % SLOTS;
const base = RANGE_START + slot * RANGE_SIZE;
const first = Math.floor(Math.random() * (RANGE_SIZE - CANDIDATES));

let free: number[] = [];

// A setup file's hooks run before the suite's own, so the list is ready before
// the first request; a server started before then binds the way it always did.
beforeAll(async () => {
  free = (
    await Promise.all(
      Array.from({ length: CANDIDATES }, async (_, i) => {
        const port = base + first + i;
        return (await canBind(port, '127.0.0.1')) && (await canBind(port, '::')) ? port : 0;
      }),
    )
  ).filter((port) => port > 0);
});

let next = 0;

net.Server.prototype.listen = function patchedListen(this: net.Server, ...args: unknown[]) {
  const [port, second] = args;
  if (port === 0 && (second === undefined || typeof second === 'function') && free.length > 0) {
    next = (next + 1) % free.length;
    return original.call(this, free[next], ...args.slice(1));
  }
  return original.apply(this, args);
} as typeof net.Server.prototype.listen;
