const express = require('express');
const session = require('express-session');
const connectPgSimple = require('connect-pg-simple');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const SESSION_SECRET = process.env.SESSION_SECRET;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const NERV_PASSWORD = process.env.NERV_PASSWORD;
const SEELE_PASSWORD = process.env.SEELE_PASSWORD;
const DATABASE_URL = process.env.DATABASE_URL;
const useDatabase = Boolean(DATABASE_URL);
app.set('trust proxy', 1);
const pool = useDatabase ? new Pool({
    connectionString: DATABASE_URL,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false }
}) : null;

if (!SESSION_SECRET || !ADMIN_PASSWORD) {
    throw new Error('SESSION_SECRET and ADMIN_PASSWORD must be set before starting the server.');
}

app.use(helmet({
    contentSecurityPolicy: false,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

app.use(session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    ...(pool ? { store: new (connectPgSimple(session))({ pool, createTableIfMissing: true }) } : {}),
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000 
    }
}));

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Çok fazla giriş denemesi. Lütfen daha sonra tekrar deneyin.' }
});

let dataWriteQueue = Promise.resolve();

function readLocalData() {
    return fs.promises.readFile(DATA_FILE, 'utf8').then(data => JSON.parse(data));
}

function writeLocalData(data) {
    const temporaryFile = `${DATA_FILE}.tmp`;
    return fs.promises.writeFile(temporaryFile, JSON.stringify(data, null, 2), 'utf8')
        .then(() => fs.promises.rename(temporaryFile, DATA_FILE));
}

async function readData() {
    if (!pool) return readLocalData();
    const result = await pool.query('SELECT data FROM app_state WHERE id = 1');
    if (result.rowCount !== 1) throw new Error('Application data is not initialized.');
    return result.rows[0].data;
}

async function initializeStorage() {
    if (!pool) return;
    await pool.query(`
        CREATE TABLE IF NOT EXISTS app_state (
            id INTEGER PRIMARY KEY,
            data JSONB NOT NULL
        )
    `);
    const result = await pool.query('SELECT 1 FROM app_state WHERE id = 1');
    if (result.rowCount === 0) {
        const initialData = await readLocalData();
        await pool.query('INSERT INTO app_state (id, data) VALUES (1, $1)', [initialData]);
        console.log('Initial data.json content migrated to PostgreSQL.');
    }
}

function queueDataUpdate(update) {
    const operation = dataWriteQueue.then(async () => {
        if (!pool) {
            const data = await readLocalData();
            const updatedData = await update(data);
            await writeLocalData(updatedData);
            return updatedData;
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');
            const result = await client.query('SELECT data FROM app_state WHERE id = 1 FOR UPDATE');
            if (result.rowCount !== 1) throw new Error('Application data is not initialized.');
            const updatedData = await update(result.rows[0].data);
            await client.query('UPDATE app_state SET data = $1 WHERE id = 1', [updatedData]);
            await client.query('COMMIT');
            return updatedData;
        } catch (error) {
            await client.query('ROLLBACK');
            throw error;
        } finally {
            client.release();
        }
    });
    dataWriteQueue = operation.catch(() => {});
    return operation;
}

function publicDataForRole(data, role) {
    const publicData = { ...data };
    if (role !== 'admin') {
        delete publicData.passwords;
        delete publicData.access_logs;
    }

    if (role === 'nerv') {
        delete publicData.seele_items;
        delete publicData.seele_stats;
        publicData.units = Array.isArray(data.units)
            ? data.units.filter(u => (u.faction || 'nerv') === 'nerv' || Boolean(u.isPublic))
            : [];
        publicData.defenses = Array.isArray(data.defenses)
            ? data.defenses.filter(d => (d.faction || 'nerv') === 'nerv' || Boolean(d.isPublic))
            : [];
    } else if (role === 'seele') {
        delete publicData.nerv_items;
        delete publicData.nerv_stats;
        publicData.units = Array.isArray(data.units)
            ? data.units.filter(u => u.faction === 'seele' || Boolean(u.isPublic))
            : [];
        publicData.defenses = Array.isArray(data.defenses)
            ? data.defenses.filter(d => d.faction === 'seele' || Boolean(d.isPublic))
            : [];
    }

    return publicData;
}

// Bağlanan her cihazın IP, Cihaz ve Sayfa Erişim Kaydını (Log) Tutma
app.use((req, res, next) => {
    const trackedPages = ['/', '/index.html', '/nerv.html', '/seele.html', '/admin_map.html', '/archive.html'];
    if (trackedPages.includes(req.path)) {
        const clientIp = String(req.ip || req.socket.remoteAddress || 'Bilinmiyor').replace('::ffff:', '');
        const userAgent = req.headers['user-agent'] || 'Bilinmeyen Cihaz';
        
        queueDataUpdate((appData) => {
                    if (!appData.access_logs) appData.access_logs = [];
                    
                    appData.access_logs.unshift({
                        time: new Date().toLocaleTimeString('tr-TR'),
                        date: new Date().toLocaleDateString('tr-TR'),
                        ip: clientIp,
                        page: req.path === '/' ? '/index.html' : req.path,
                        device: userAgent
                    });

                    // Dosyanın aşırı büyümemesi için son 200 girişi tut
                    if (appData.access_logs.length > 200) {
                        appData.access_logs = appData.access_logs.slice(0, 200);
                    }
                    return appData;
                })
            .catch(error => console.error('Erişim günlüğü kaydedilemedi:', error));
    }
    next();
});

app.use(express.static(path.join(__dirname, 'public')));

const requireAdmin = (req, res, next) => {
    if (req.session && req.session.role === 'admin') {
        next();
    } else {
        res.status(401).json({ error: 'Yetkisiz erişim!' });
    }
};

app.post('/api/login', loginLimiter, async (req, res) => {
    const { password, role } = req.body;
    if (typeof password !== 'string' || !['admin', 'nerv', 'seele'].includes(role)) {
        return res.status(400).json({ error: 'Geçersiz giriş bilgileri.' });
    }

    try {
        const appData = await readData();
        const passwords = appData.passwords || {};
        const expectedPassword = role === 'admin'
            ? ADMIN_PASSWORD
            : role === 'nerv'
                ? (NERV_PASSWORD || passwords.nerv_user)
                : (SEELE_PASSWORD || passwords.seele_user);
        if (typeof expectedPassword !== 'string') {
            return res.status(500).json({ error: 'Giriş yapılandırması eksik.' });
        }

        if (password === expectedPassword) {
            req.session.role = role;
            return res.json({ success: true, message: 'Giriş başarılı.' });
        }
        return res.status(403).json({ success: false, error: 'Hatalı şifre!' });
    } catch (error) {
        console.error('Giriş verisi okunamadı:', error);
        return res.status(500).json({ error: 'Veri okuma hatası.' });
    }
});

app.get('/api/session', (req, res) => {
    const authenticated = Boolean(req.session && req.session.role);
    res.json({
        authenticated,
        role: authenticated ? req.session.role : null
    });
});

app.post('/api/logout', (req, res) => {
    if (!req.session) {
        return res.json({ success: true });
    }
    req.session.destroy(err => {
        if (err) {
            console.error('Oturum sonlandırılamadı:', err);
            return res.status(500).json({ error: 'Oturum sonlandırılamadı.' });
        }
        res.clearCookie('connect.sid');
        return res.json({ success: true });
    });
});

app.get('/api/data', async (req, res) => {
    if (!req.session || !req.session.role) {
        return res.status(401).json({ error: 'Yetkisiz erişim!' });
    }

    try {
        const data = await readData();
        res.json(publicDataForRole(data, req.session.role));
    } catch (error) {
        console.error('Veri okunamadı:', error);
        res.status(500).json({ error: 'Veri okuma hatası.' });
    }
});

app.post('/api/data', requireAdmin, async (req, res) => {
    const newData = req.body;
    if (!newData || typeof newData !== 'object' || Array.isArray(newData) || !newData.passwords) {
        return res.status(400).json({ error: 'Geçersiz veri.' });
    }

    try {
        await queueDataUpdate(currentData => ({
            ...newData,
            access_logs: currentData.access_logs || newData.access_logs || []
        }));
        res.json({ success: true });
    } catch (error) {
        console.error('Veri kaydedilemedi:', error);
        res.status(500).json({ error: 'Veri kaydedilemedi.' });
    }
});

initializeStorage()
    .then(() => {
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`EVA Tactical Server running on port ${PORT}${useDatabase ? ' with PostgreSQL' : ' with local JSON storage'}`);
        });
    })
    .catch(error => {
        console.error('Storage initialization failed:', error);
        process.exitCode = 1;
    });