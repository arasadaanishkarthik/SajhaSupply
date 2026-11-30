import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import mongoose from 'mongoose';

const execFileAsync = promisify(execFile);
let listenersRegistered = false;

async function resolveSrvViaSystemDns(hostname) {
  if (!/^[a-z0-9.-]+$/i.test(hostname)) {
    throw new Error('Invalid MongoDB SRV hostname');
  }
  if (process.platform !== 'win32') {
    throw new Error('System SRV fallback is only supported on Windows');
  }

  const srvCmd = `Resolve-DnsName -Type SRV _mongodb._tcp.${hostname} | Select-Object NameTarget,Port | ConvertTo-Json -Compress`;
  const txtCmd = `Resolve-DnsName -Type TXT ${hostname} | Select-Object -ExpandProperty Strings | ConvertTo-Json -Compress`;

  const [{ stdout: srvOut }, { stdout: txtOut }] = await Promise.all([
    execFileAsync('powershell.exe', ['-NoProfile', '-Command', srvCmd], { timeout: 10000 }),
    execFileAsync('powershell.exe', ['-NoProfile', '-Command', txtCmd], { timeout: 10000 }).catch(() => ({ stdout: '' })),
  ]);

  const parsedSrv = JSON.parse(srvOut || '[]');
  const records = Array.isArray(parsedSrv) ? parsedSrv : [parsedSrv];
  const hosts = records
    .filter((r) => r?.NameTarget && r?.Port)
    .map((r) => `${String(r.NameTarget).replace(/\.$/, '')}:${r.Port}`);

  if (hosts.length === 0) {
    throw new Error(`No SRV records resolved for ${hostname}`);
  }

  let txtParams = new URLSearchParams();
  if (txtOut && txtOut.trim()) {
    try {
      const parsedTxt = JSON.parse(txtOut);
      const txtStr = Array.isArray(parsedTxt) ? parsedTxt.join('&') : String(parsedTxt);
      txtParams = new URLSearchParams(txtStr);
    } catch {
      // Optional TXT record
    }
  }

  return { hosts, txtParams };
}

async function buildDirectMongoUriFromSrv(srvUri) {
  const url = new URL(srvUri);
  const { hosts, txtParams } = await resolveSrvViaSystemDns(url.hostname);

  const auth = url.username
    ? `${url.username}${url.password ? `:${url.password}` : ''}@`
    : '';
  const dbPath = url.pathname && url.pathname !== '/' ? url.pathname : '/';

  const params = new URLSearchParams(url.searchParams);
  for (const [k, v] of txtParams.entries()) {
    if (!params.has(k)) params.set(k, v);
  }
  if (!params.has('tls') && !params.has('ssl')) {
    params.set('tls', 'true');
  }

  const queryStr = params.toString();
  return `mongodb://${auth}${hosts.join(',')}${dbPath}${queryStr ? `?${queryStr}` : ''}`;
}

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) throw new Error('MONGODB_URI is required');
  mongoose.set('strictQuery', true);

  if (!listenersRegistered) {
    listenersRegistered = true;
    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err.message);
    });
    mongoose.connection.on('disconnected', () => {
      if (process.env.NODE_ENV !== 'test') {
        console.warn('MongoDB connection lost');
      }
    });
  }

  const options = {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    maxPoolSize: 20,
  };

  try {
    await mongoose.connect(uri, options);
  } catch (err) {
    const isSrvDnsError =
      uri.startsWith('mongodb+srv://') &&
      /querySrv\s+(ECONNREFUSED|ETIMEOUT|ENOTFOUND|ESERVFAIL)/i.test(err?.message || '');
    if (!isSrvDnsError) throw err;

    console.warn('Node SRV DNS lookup failed, retrying with Windows system DNS resolution...');
    const directUri = await buildDirectMongoUriFromSrv(uri);
    await mongoose.connect(directUri, options);
  }

  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}
