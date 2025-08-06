const mysql = require('mysql2');
const express = require('express');
const cors = require('cors');
const axios = require('axios'); // For making HTTP requests

// Create a connection to the database
const connection = mysql.createConnection({
    host: 'localhost', // Replace with your MySQL host
    user: 'root',      // Replace with your MySQL username
    password: 'n3u3da!', // Replace with your MySQL password
    database: 'portfolio' // Replace with your database name
});

// Connect to the database
connection.connect((err) => {
    if (err) {
        console.error('Error connecting to the database:', err.message);
        return;
    }
    console.log('Connected to the MySQL database');
});

// Initialize Express app
const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());

app.get('/api/holdings', (req, res) => {
    const query = 'SELECT * FROM assets'; // Fetch all holdings from the assets table
    connection.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching holdings:', err.message);
            res.status(500).json({ error: 'Failed to fetch holdings' });
            return;
        }
        res.json(results); // Send holdings data as JSON
    });
});

app.get('/api/finance/:symbol', async (req, res) => {
    const { symbol } = req.params;
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;

    try {
        const response = await axios.get(url);
        console.log(`Fetched data for ${symbol}:`, response.data);
        res.json(response.data);
    } catch (error) {
        console.error(`Error fetching data for ${symbol}:`, error.message);
        res.status(500).send('Failed to fetch data');
    }
});

app.post('/api/addasset', (req, res) => {
    const { symbol, name, quantity, buyPrice, buyDate } = req.body;

    const query = 'INSERT INTO assets (namee, symbol, quantity, buy_price, buy_date) VALUES (?, ?, ?, ?, ?)';
    connection.query(query, [name, symbol, quantity, buyPrice, buyDate], (err, results) => {
        if (err) {
            console.error('Error adding stock:', err.message);
            res.status(500).send('Internal Server Error');
            return;
        }

        res.json({ symbol, name, quantity, buyPrice, buyDate });
    });
});

// API endpoint to calculate portfolio metrics
app.get('/api/portfolio/metrics', async (req, res) => {
    const query = 'SELECT namee, symbol, quantity, buy_price FROM assets'; // Fetch data from the asset table
    connection.query(query, async (err, results) => {
        if (err) {
            console.error('Error fetching asset data:', err.message);
            res.status(500).send('Internal Server Error');
            return;
        }

        let totalInvested = 0;
        let portfolioValue = 0;
        let profitLoss = 0;
        let dayChange = 0;

        // Fetch live prices and calculate metrics for each asset
        for (const asset of results) {
            const { symbol, quantity, buy_price } = asset;
            const { currentPrice, previousClose } = await getCurrentPriceAndDayChange(symbol); // Fetch live price and previous close
            const invested = quantity * buy_price;
            const value = quantity * currentPrice;
            const assetDayChange = (currentPrice - previousClose) * quantity;

            totalInvested += invested;
            portfolioValue += value;
            profitLoss += value - invested;
            dayChange += assetDayChange;
        }

        // Respond with calculated metrics
        res.json({
            totalInvested,
            portfolioValue,
            profitLoss,
            dayChange
        });
    });
});

// Function to fetch live price and previous closing price from Yahoo Finance API
async function getCurrentPriceAndDayChange(symbol) {
    try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
        const response = await axios.get(url);
        const meta = response.data.chart.result[0].meta;

        const currentPrice = meta.regularMarketPrice || 0; // Current price
        const previousClose = meta.previousClose || 0; // Previous closing price

        return { currentPrice, previousClose };
    } catch (error) {
        console.error(`Error fetching price for ${symbol}:`, error.message);
        return { currentPrice: 0, previousClose: 0 }; // Return 0 if there's an error
    }
}

// Function to fetch live price from Yahoo Finance API
async function getCurrentPrice(symbol) {
    try {
        const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;
        const response = await axios.get(url);
        const price = response.data.chart.result[0].meta.regularMarketPrice; // Extract live price
        return price || 0;
    } catch (error) {
        console.error(`Error fetching price for ${symbol}:`, error.message);
        return 0; // Return 0 if there's an error
    }
}

// Start the server
app.listen(PORT, () => {
    console.log(`Backend API running at http://localhost:${PORT}`);
});

// Export the connection for use in other parts of the application
module.exports = connection;