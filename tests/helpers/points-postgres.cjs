const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { Pool } = require('pg');
const { createNativeCluster } = require('./native-cluster.cjs');

async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

exports.startPointsPostgres = async function startPointsPostgres({ referralOnly = true, cashPayouts = false } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'pth-points-postgres-'));
  const port = await freePort();
  let pool,cluster,stopPromise;
  const disconnects = new Set();
  try {
    cluster = await createNativeCluster({
      databaseDir: path.join(directory, 'cluster'), port, user: 'postgres',
      password: 'disposable-test-only',
      postgresFlags: ['-h', '127.0.0.1', '-c', 'max_connections=30'],
    });
    await cluster.initialise();
    await cluster.start();
    pool = new Pool({ host: '127.0.0.1', port, user: 'postgres',
      password: 'disposable-test-only', database: 'postgres', max: 18 });
    // pg-pool.end() can resolve after removing an idle client but BEFORE its
    // socket closes. PostgreSQL must remain alive until every client emits end.
    pool.on('connect',client=>{
      const closed=new Promise(resolve=>client.once('end',()=>{disconnects.delete(closed);resolve();}));
      disconnects.add(closed);
    });
    const root = path.resolve(__dirname, '../..');
    for (const file of ['tests/fixtures/points-wallet.sql',
      'supabase/proposals/atomic-order-numbering.sql', 'supabase/proposals/subgestor-review.sql',
      'supabase/migrations/20261122115426_points_wallet.sql',
      ...(referralOnly ? ['supabase/migrations/20261122175858_points_referral_sales_only.sql'] : []),
      ...(cashPayouts ? ['supabase/migrations/20261122233906_points_cash_payouts.sql'] : [])]) {
      await pool.query(await readFile(path.join(root, file), 'utf8'));
    }
    return {
      query: (...args) => pool.query(...args),
      connect: () => pool.connect(),
      async service(sql, params = []) {
        const client = await pool.connect();
        try {
          await client.query('set role service_role');
          return await client.query(sql, params);
        } finally {
          await client.query('reset role');
          client.release();
        }
      },
      stop() { return stopPromise ||= (async()=>{try{await pool.end();await Promise.all([...disconnects]);}finally{try{await cluster.stop();}finally{await rm(directory,{recursive:true,force:true});}}})(); },
    };
  } catch (error) {
    if (pool) await pool.end().catch(() => {});
    await Promise.all([...disconnects]);
    await cluster?.stop().catch(() => {});
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
};
