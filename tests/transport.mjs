import { createMockHandler, createMockServer } from '../scripts/mock-api.mjs';

export async function testTransport(t, options) {
  if (process.env.API_TEST_TRANSPORT === 'http') {
    const server = createMockServer(options);
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
    return { url: `http://127.0.0.1:${server.address().port}`, fetcher: fetch };
  }
  // Exercise the very same Node request handler without opening a TCP socket.
  // The optional HTTP mode above exercises the real network adapter as well.
  const handler = createMockHandler(options);
  const fetcher = (url, { method = 'GET', signal } = {}) => new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(Error('Aborted')); return; }
    const headers = new Headers();
    const response = {
      destroyed: false,
      statusCode: 200,
      setHeader: (name, value) => headers.set(name, value),
      writeHead(code) { this.statusCode = code; },
      end(body) { resolve(new Response(body, { status: this.statusCode, headers })); },
    };
    Promise.resolve(handler({ method, url: new URL(url).pathname }, response)).catch(reject);
  });
  return { url: 'http://mock.test', fetcher };
}
