const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const session = require('express-session');
const bcrypt = require('bcrypt');

const app = express();
const saltRounds = 10;

app.use(cors({ 
    origin: 'http://localhost:3000', 
    credentials: true 
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
    secret: 'swiftwheels_fms_practical_2025',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        secure: false, 
        maxAge: 24 * 60 * 60 * 1000 
    }
}));

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '', 
    database: 'fms'
});

db.connect(err => {
    if (err) {
        console.error('CRITICAL: Database connection error ->', err.message);
    } else {
        console.log('MySQL Database Engine Linked Successfully.');
    }
});

app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required.' });
    }

    try {
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        
        db.query('INSERT INTO Users (Username, Password) VALUES (?, ?)', [username, hashedPassword], (err) => {
            if (err) {
                console.error("Registration Error Database Log:", err.message);
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ success: false, message: 'Username already exists.' });
                }
                return res.status(400).json({ success: false, message: 'Database error creating account.' });
            }
            return res.status(201).json({ success: true, message: 'Account created successfully!' });
        });
    } catch (hashError) {
        return res.status(500).json({ success: false, message: 'Encryption processing error.' });
    }
});

app.post('/api/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password required.' });
    }

    db.query('SELECT * FROM users WHERE username = ?', [username], async (err, results) => {
        if (err) {
            console.error("SQL Login Target Error:", err.message);
            return res.status(500).json({ success: false, message: 'Database process connection dropped.' });
        }
        
        if (results.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid Username.' });
        }
        
        const user = results[0];
        const databaseHash = user.Password || user.password;

        if (!databaseHash) {
            console.error("Mapping Warning: Ensure column key matching criteria fields exist on schema.");
            return res.status(500).json({ success: false, message: 'Database table structure mismatch.' });
        }

        try {
            const match = await bcrypt.compare(password, databaseHash);
            if (match) {
                req.session.user = { 
                    id: user.userid || user.userid || user.id, 
                    username: user.username || user.username 
                };
                return res.json({ success: true, message: 'Login execution verified!' });
            }
            return res.status(401).json({ success: false, message: 'Wrong password credentials.' });
        } catch (bcryptError) {
            return res.status(500).json({ success: false, message: 'Cryptographic comparison tracking dropped.' });
        }
    });
});

app.post('/api/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) return res.status(500).json({ success: false, message: 'Could not log out.' });
        res.clearCookie('connect.sid'); 
        return res.json({ success: true, message: 'Logged out successfully.' });
    });
});

app.get('/api/session', (req, res) => {
    if (req.session.user) {
        return res.json({ loggedIn: true, user: req.session.user });
    } else {
        return res.json({ loggedIn: false });
    }
});

app.post('/api/drivers', (req, res) => {
    const { FirstName, LastName, Gender, Telephone, LicenseNumber, Address, HireDate } = req.body;
    db.query('INSERT INTO Driver (FirstName, LastName, Gender, Telephone, LicenseNumber, Address, HireDate) VALUES (?,?,?,?,?,?,?)',
    [FirstName, LastName, Gender, Telephone, LicenseNumber, Address, HireDate], (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
    });
});

app.get('/api/drivers', (req, res) => {
    db.query('SELECT * FROM Driver', (err, data) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json(data);
    });
});

app.post('/api/vehicles', (req, res) => {
    const { VehicleCode, PlateNumber, VehicleType, Brand, Capacity, Status, PurchaseDate } = req.body;
    db.query('INSERT INTO Vehicle (VehicleCode, PlateNumber, VehicleType, Brand, Capacity, Status, PurchaseDate) VALUES (?,?,?,?,?,?,?)',
    [VehicleCode, PlateNumber, VehicleType, Brand, Capacity, Status, PurchaseDate], (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
    });
});

app.get('/api/vehicles', (req, res) => {
    db.query('SELECT * FROM Vehicle', (err, data) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json(data);
    });
});

app.post('/api/trips', (req, res) => {
    const { DriverID, VehicleCode, DepartureLocation, Destination, DepartureDate, ReturnDate, FuelUsed, TripStatus } = req.body;
    db.query('INSERT INTO Trip (DriverID, VehicleCode, DepartureLocation, Destination, DepartureDate, ReturnDate, FuelUsed, TripStatus) VALUES (?,?,?,?,?,?,?,?)',
    [DriverID, VehicleCode, DepartureLocation, Destination, DepartureDate, ReturnDate, FuelUsed, TripStatus], (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
    });
});

app.get('/api/trips', (req, res) => {
    const sql = `SELECT t.*, concat(d.FirstName, ' ', d.LastName) AS DriverName, v.PlateNumber FROM Trip t 
                 JOIN Driver d ON t.DriverID = d.DriverID 
                 JOIN Vehicle v ON t.VehicleCode = v.VehicleCode`;
    db.query(sql, (err, data) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json(data);
    });
});

app.put('/api/trips/:id', (req, res) => {
    const { DriverID, VehicleCode, DepartureLocation, Destination, DepartureDate, ReturnDate, FuelUsed, TripStatus } = req.body;
    db.query('UPDATE Trip SET DriverID=?, VehicleCode=?, DepartureLocation=?, Destination=?, DepartureDate=?, ReturnDate=?, FuelUsed=?, TripStatus=? WHERE TripID=?',
    [DriverID, VehicleCode, DepartureLocation, Destination, DepartureDate, ReturnDate, FuelUsed, TripStatus, req.params.id], (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
    });
});

app.delete('/api/trips/:id', (req, res) => {
    db.query('DELETE FROM Trip WHERE TripID = ?', [req.params.id], (err) => {
        if (err) return res.status(500).json({ success: false, error: err.message });
        return res.json({ success: true });
    });
});

const PORT = 5000;
app.listen(PORT, () => console.log(`Fleet Management Backend service active on port ${PORT}`));