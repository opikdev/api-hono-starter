import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { expect, it } from 'vitest';

it('pnpm dev serves the API with its own database and stops cleanly', async () => {
  const { DATABASE_URL: _url, PORT: _port, ...env } = process.env;
  const dev = spawn(process.execPath, ['scripts/dev.ts'], { env });
  const exited = once(dev, 'exit');
  try {
    let output = '';
    const url = await new Promise<string>((done, fail) => {
      const read = (chunk: Buffer) => {
        output += chunk;
        const address = /API ready on (http:\/\/localhost:\d+)/.exec(output)?.[1];
        if (address) done(address);
      };
      dev.stdout.on('data', read);
      dev.stderr.on('data', read);
      exited.then(() => fail(new Error(`pnpm dev exited early:\n${output}`)));
    });
    const response = await fetch(`${url}/v1/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'demo@example.com', password: 'demo-password-123' }),
    });
    expect(response.status).toBe(201);
  } finally {
    dev.kill('SIGTERM');
  }
  expect((await exited)[0]).toBe(0);
});
