const express = require('express');
const fs = require('fs');
const path = require('path');
const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname)));

const DATA_FILE = path.join(__dirname, 'data.json');

const defaultData = {
    passwords: {
        nerv_user: "nerv123",
        seele_user: "seele123"
    },
    nerv_stats: { eko: 5, mor: 5, sav: 5, layers: 22, m1: 10, m2: 15, m3: 5 },
    seele_stats: { eko: 5, mor: 5, sav: 5 },
    nerv_items: [],
    seele_items: [],
    craters: [],
    units: [],
    speedMultiplier: 1,
    geo: {
        nerv: { lat: 35.2, lng: 135.0 },
        seele: { lat: 40.0, lng: 140.0 },
        angel: { lat: 35.5, lng: 139.7 },
        angelName: "4th ANGEL: SACHIEL",
        angelActive: false
    }
};

function readData() {
    if (!fs.existsSync(DATA_FILE)) {
        fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
    }
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        let parsed = JSON.parse(data);
        if(!parsed.speedMultiplier) parsed.speedMultiplier = 1;
        return parsed;
    } catch (e) {
        return defaultData;
    }
}

function writeData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

let appData = readData();

app.get('/api/data', (req, res) => {
    appData = readData();
    res.json(appData);
});

app.post('/api/data', (req, res) => {
    appData = req.body;
    writeData(appData);
    res.json({ success: true });
});

app.listen(PORT, () => {
    console.log(`EVA Tactical Server running on http://localhost:${PORT}`);
});