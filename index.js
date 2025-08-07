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

app.get('/api/investments', (req, res) => {
    const query = 'SELECT namee AS name, quantity, buy_price FROM assets'; // Fetch asset name, quantity, and buy price
    connection.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching investments data:', err.message);
            res.status(500).json({ error: 'Failed to fetch investments data' });
            return;
        }

        // Calculate investment amounts for each asset
        const investments = results.map(asset => ({
            name: asset.name,
            investment: asset.quantity * asset.buy_price // Total investment = quantity * buy price
        }));
        //console.log('Investments Data:', investments); // Log the investments data
         // Respond with the investments data
        res.json(investments); // Send investments data as JSON
    });
});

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

// In your backend server file
app.get('/api/tradedata', (req, res) => {
    connection.query('SELECT * FROM trades', (err, results) => {
        if (err) {
            console.error('Error fetching trades:', err.message);
            res.status(500).send('Error fetching trades');
        } else {
            res.json(results);
        }
    });
});


app.get('/api/portfolio/performance', (req, res) => {
    const query = `
        SELECT date, portfolio_value 
        FROM portfolio_performance 
        ORDER BY date ASC
    `;
    connection.query(query, (err, results) => {
        if (err) {
            console.error('Error fetching portfolio performance:', err.message);
            res.status(500).json({ error: 'Failed to fetch portfolio performance' });
            return;
        }
        //console.log('Portfolio Performance Data:', results); // Log the portfolio performance data
         // Respond with the portfolio performance data
        res.json(results); // Send historical performance data as JSON
    });
});

app.get('/api/finance/:symbol', async (req, res) => {
    const { symbol } = req.params;
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`;

    try {
        const response = await axios.get(url);
        //console.log(`Fetched data for ${symbol}:`, response.data);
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

app.post('/api/addtrade', (req, res) => {
    const { symbol, name, quantity, price, total, tradeType, date } = req.body;
    console.log('Received trade data:', { symbol, name, quantity, price, total, tradeType, date });
    const query = 'INSERT INTO trades (symbol, name, qty, price,total, type, datetime) VALUES (?, ?, ?, ?, ?, ?, ?)';
    connection.query(query, [symbol,name, quantity, price, total, tradeType, date], (err, results) => {
        if (err) {
            console.error('Error adding stock:', err.message);
            res.status(500).send('Internal Server Error');
            return;
        }

        res.json({ symbol, name, quantity, price, total, tradeType, date });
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