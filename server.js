const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(helmet({
    contentSecurityPolicy: false,
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use(session({
    secret: process.env.SESSION_SECRET || 'nerv-secret-key-alpha-99',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, 
        httpOnly: true,
        maxAge: 24 * 60 * 60 * 1000 
    }
}));

// Bağlanan her cihazın IP, Cihaz ve Sayfa Erişim Kaydını (Log) Tutma
app.use((req, res, next) => {
    const trackedPages = ['/', '/index.html', '/nerv.html', '/seele.html', '/admin_map.html'];
    if (trackedPages.includes(req.path)) {
        const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'Bilinmiyor';
        const userAgent = req.headers['user-agent'] || 'Bilinmeyen Cihaz';
        
        fs.readFile(DATA_FILE, 'utf8', (err, data) => {
            if (!err) {
                try {
                    const appData = JSON.parse(data);
                    if (!appData.access_logs) appData.access_logs = [];
                    
                    appData.access_logs.unshift({
                        time: new Date().toLocaleTimeString('tr-TR'),
                        date: new Date().toLocaleDateString('tr-TR'),
                        ip: clientIp.replace('::ffff:', ''),
                        page: req.path === '/' ? '/index.html' : req.path,
                        device: userAgent
                    });

                    // Dosyanın aşırı büyümemesi için son 200 girişi tut
                    if (appData.access_logs.length > 200) {
                        appData.access_logs = appData.access_logs.slice(0, 200);
                    }

                    fs.writeFile(DATA_FILE, JSON.stringify(appData, null, 2), 'utf8', () => {});
                } catch (e) {}
            }
        });
    }
    next();
});

app.use(express.static(path.join(__dirname, 'public')));

const requireAdmin = (req, res, next) => {
    if (req.session && req.session.isAdmin) {
        next();
    } else {
        res.status(401).json({ error: 'Yetkisiz erişim!' });
    }
};

app.post('/api/login', (req, res) => {
    const { password } = req.body;
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ error: 'Sunucu hatası.' });
        try {
            const appData = JSON.parse(data);
            const adminPass = appData.passwords && appData.passwords.admin ? appData.passwords.admin : 'munadmin';

            if (password === adminPass) {
                req.session.isAdmin = true;
                res.json({ success: true, message: 'Giriş başarılı.' });
            } else {
                res.status(403).json({ success: false, error: 'Hatalı şifre!' });
            }
        } catch (e) {
            res.status(500).json({ error: 'Veri okuma hatası.' });
        }
    });
});

app.get('/api/data', (req, res) => {
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ error: 'Veri okunamadı.' });
        try {
            res.json(JSON.parse(data));
        } catch (e) {
            res.status(500).json({ error: 'JSON parse hatası.' });
        }
    });
});

app.post('/api/data', requireAdmin, (req, res) => {
    const newData = req.body;
    fs.writeFile(DATA_FILE, JSON.stringify(newData, null, 2), 'utf8', (err) => {
        if (err) return res.status(500).json({ error: 'Veri kaydedilemedi.' });
        res.json({ success: true });
    });
});

app.listen(PORT, '0.0.0.0', () => {
    console.log(`EVA Tactical Server running on port ${PORT}`);
});