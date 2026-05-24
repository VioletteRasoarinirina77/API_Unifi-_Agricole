 // api-gateway/index_simple.js
const cors = require('cors');
const http = require('http');

const app = express();
const PORT = 5000;
const API_KEY = 'agriculture-secret-key-2024';

app.use(cors());
app.use(express.json());

const authMiddleware = (req, res, next) => {
  const publicPaths = ['/health', '/', '/docs'];
  if (publicPaths.includes(req.path)) return next();
  const authHeader = req.headers.authorization;
  const token = authHeader.split(' ')[1];
  if (token !== API_KEY) return res.status(403).json({ error: 'Token invalide' });
  next();
};

app.use('/api', authMiddleware);

app.get('/health', (req, res) => {
  res.json({ status: 'healthy', port: PORT });
});

app.get('/', (req, res) => {
  res.json({ name: 'API Gateway', port: PORT });
});

function proxyRequest(targetPort, targetPath, req, res) {
  const options = {
    hostname: 'localhost',
    port: targetPort,
    path: targetPath,
    method: req.method,
    headers: { 'Content-Type': 'application/json', 'Authorization': req.headers.authorization || '' }
  };
  const proxy = http.request(options, (proxyRes) => {
    res.writeHead(proxyRes.statusCode, { 'Content-Type': 'application/json' });
    let body = '';
    proxyRes.on('data', chunk => body += chunk);
    proxyRes.on('end', () => {
      try {
        if (body) res.end(JSON.stringify(JSON.parse(body)));
        else res.end('{}');
      } catch (e) { res.end(body); }
    });
  });
  proxy.on('error', () => res.status(503).json({ error: 'Service unavailable' }));
  if (req.body && Object.keys(req.body).length > 0) proxy.write(JSON.stringify(req.body));
  proxy.end();
}

app.post('/api/predict', (req, res) => proxyRequest(8002, '/predict', req, res));
app.post('/api/recommend', (req, res) => proxyRequest(8003, '/recommend', req, res));
app.get('/api/regions', (req, res) => proxyRequest(8001, '/regions', req, res));
app.get('/api/analytics/statistics', (req, res) => proxyRequest(8004, '/analytics/statistics', req, res));

app.listen(PORT, () => {
  console.log('API Gateway on port ' + PORT);
});
