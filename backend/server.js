require('dotenv').config()

const express = require('express')
const cors = require('cors')

const app = express()
const PORT = process.env.PORT || 8080

app.use(cors())
app.use(express.json())

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// Ping endpoint for Telegram WebApp - returns exactly "pong" as per requirements
app.get('/ping', (req, res) => {
  const { userId } = req.query
  console.log('Ping received from:', userId || 'unknown user')

  // Return plain text "pong" to match the requirement
  res.type('text/plain').send('pong')
})

// Stats endpoint - returns player stats from request body if provided
app.post('/stats', (req, res) => {
  const { userId, score, level, coins } = req.body
  console.log('Stats received:', { userId, score, level, coins })

  // Here you would save to database in production
  // For now just return the saved stats
  res.json({
    success: true,
    message: 'Stats saved successfully',
    data: { userId, score, level, coins }
  })
})

// Get player stats (stub - in production would fetch from DB)
app.get('/stats/:userId', (req, res) => {
  const { userId } = req.params
  console.log('Fetching stats for:', userId)

  // Return dummy data for now
  res.json({
    success: true,
    data: {
      userId,
      score: 0,
      level: 1,
      coins: 0,
      lastLogin: new Date().toISOString()
    }
  })
})

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
  console.log(`Health check: http://localhost:${PORT}/health`)
  console.log(`Ping endpoint: http://localhost:${PORT}/ping?userId=test`)
})
