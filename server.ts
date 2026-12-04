import http from 'node:http';
import next from 'next';

(process.env as Record<string, string | undefined>).NODE_ENV = 'production';

const hostname = process.env.HOST || '0.0.0.0';
const port = Number.parseInt(process.env.PORT || '3000', 10);

const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const server = http.createServer((req, res) => {
      void handle(req, res);
    });

    server.listen(port, hostname, () => {
      console.log(`Ready on http://${hostname}:${port}`);
    });
  })
  .catch((error: unknown) => {
    console.error('Failed to start Next.js production server:', error);
    process.exit(1);
  });
