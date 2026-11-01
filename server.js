const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// Büyük Base64 fotoğraflar için istek limitini 50MB'a çıkardık
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

app.use(express.static(path.join(__dirname)));

// Veriyi oku
app.get('/api/data', (req, res) => {
    fs.readFile(DATA_FILE, 'utf8', (err, data) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Veri okunamadı.' });
        }
        try {
            res.json(JSON.parse(data));
        } catch (e) {
            res.status(500).json({ error: 'JSON parse hatası.' });
        }
    });
});

// Veriyi kaydet ve güncelle
app.post('/api/data', (req, res) => {
    const newData = req.body;
    
    fs.writeFile(DATA_FILE, JSON.stringify(newData, null, 2), 'utf8', (err) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'Veri kaydedilemedi.' });
        }
        res.json({ success: true });
    });
});

// Render ve yerel ağ uyumlu dinleme
app.listen(PORT, '0.0.0.0', () => {
    console.log(`EVA Tactical Server running on port ${PORT}`);
});