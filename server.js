const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const axios = require('axios');
const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');

require('dotenv').config();

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Database connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Perplexity API configuration
const PERPLEXITY_API_KEY = process.env.PERPLEXITY_API_KEY;
const PERPLEXITY_API_URL = 'https://api.perplexity.ai/chat/completions';

// Utility function to generate session ID
function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// API Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Market research endpoint
app.post('/api/research', async (req, res) => {
    try {
        const { query, researchType = 'competitive_analysis' } = req.body;
        
        if (!query) {
            return res.status(400).json({ error: 'Query is required' });
        }

        const sessionId = generateSessionId();

        // Store research session
        await pool.query(
            'INSERT INTO research_sessions (session_id, query_text, research_type) VALUES ($1, $2, $3)',
            [sessionId, query, researchType]
        );

        // Prepare prompt based on research type
        let prompt = '';
        switch (researchType) {
            case 'competitive_analysis':
                prompt = `Conduct a comprehensive competitive analysis for: ${query}. Identify key competitors, their strengths and weaknesses, market positioning, and recent developments. Provide specific data and citations.`;
                break;
            case 'market_gaps':
                prompt = `Identify market gaps and opportunities for: ${query}. Analyze unmet customer needs, underserved segments, and potential areas for innovation. Provide specific examples and citations.`;
                break;
            case 'industry_trends':
                prompt = `Analyze current industry trends for: ${query}. Identify emerging technologies, consumer behavior changes, regulatory developments, and future projections. Provide specific data and citations.`;
                break;
            default:
                prompt = `Provide comprehensive market research about: ${query}. Include competitive landscape, market gaps, and industry trends with specific data and citations.`;
        }

        // Call Perplexity API
        const perplexityResponse = await axios.post(
            PERPLEXITY_API_URL,
            {
                model: 'sonar-medium-online',
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert market research analyst. Provide detailed, data-driven analysis with specific citations from reliable sources. Structure your response with clear sections and actionable insights.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ],
                max_tokens: 2000,
                temperature: 0.7
            },
            {
                headers: {
                    'Authorization': `Bearer ${PERPLEXITY_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        const researchContent = perplexityResponse.data.choices[0].message.content;

        // Store research results
        await pool.query(
            'INSERT INTO research_results (session_id, content, citations, insights) VALUES ($1, $2, $3, $4)',
            [sessionId, researchContent, JSON.stringify({ sources: [] }), 'Key insights extracted from research']
        );

        // Parse and extract structured data (simplified - in real implementation, use more sophisticated parsing)
        if (researchType === 'competitive_analysis') {
            const competitors = extractCompetitors(researchContent);
            for (const competitor of competitors) {
                await pool.query(
                    'INSERT INTO competitors (session_id, company_name, strengths, weaknesses, market_share) VALUES ($1, $2, $3, $4, $5)',
                    [sessionId, competitor.name, competitor.strengths, competitor.weaknesses, competitor.marketShare]
                );
            }
        } else if (researchType === 'market_gaps') {
            const gaps = extractMarketGaps(researchContent);
            for (const gap of gaps) {
                await pool.query(
                    'INSERT INTO market_gaps (session_id, gap_description, opportunity_size, target_audience) VALUES ($1, $2, $3, $4)',
                    [sessionId, gap.description, gap.opportunitySize, gap.targetAudience]
                );
            }
        }

        res.json({
            sessionId,
            content: researchContent,
            researchType,
            timestamp: new Date().toISOString()
        });

    } catch (error) {
        console.error('Research error:', error);
        res.status(500).json({ error: 'Research failed', details: error.message });
    }
});

// Helper functions for data extraction (simplified)
function extractCompetitors(content) {
    // Simplified extraction - in production, use more sophisticated NLP
    const competitors = [];
    const lines = content.split('\n');
    
    for (const line of lines) {
        if (line.includes('Competitor:') || line.includes('Company:')) {
            competitors.push({
                name: line.split(':')[1]?.trim() || 'Unknown',
                strengths: '',
                weaknesses: '',
                marketShare: ''
            });
        }
    }
    
    return competitors.length > 0 ? competitors : [{ name: 'Extracted from research', strengths: '', weaknesses: '', marketShare: '' }];
}

function extractMarketGaps(content) {
    const gaps = [];
    const lines = content.split('\n');
    
    for (const line of lines) {
        if (line.includes('Gap:') || line.includes('Opportunity:')) {
            gaps.push({
                description: line.split(':')[1]?.trim() || 'Opportunity identified',
                opportunitySize: '',
                targetAudience: ''
            });
        }
    }
    
    return gaps.length > 0 ? gaps : [{ description: 'Market gap identified in research', opportunitySize: '', targetAudience: '' }];
}

// Get research history
app.get('/api/research/history', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM research_sessions ORDER BY created_at DESC LIMIT 10'
        );
        res.json(result.rows);
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

// Generate PDF report
app.get('/api/report/:sessionId', async (req, res) => {
    try {
        const { sessionId } = req.params;
        
        const sessionResult = await pool.query(
            'SELECT * FROM research_sessions WHERE session_id = $1',
            [sessionId]
        );
        
        const researchResult = await pool.query(
            'SELECT * FROM research_results WHERE session_id = $1',
            [sessionId]
        );

        if (sessionResult.rows.length === 0) {
            return res.status(404).json({ error: 'Session not found' });
        }

        const doc = new PDFDocument();
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename=research-report-${sessionId}.pdf`);
        
        doc.pipe(res);
        
        // PDF content
        doc.fontSize(20).text('Market Research Report', { align: 'center' });
        doc.moveDown();
        doc.fontSize(12).text(`Query: ${sessionResult.rows[0].query_text}`);
        doc.text(`Research Type: ${sessionResult.rows[0].research_type}`);
        doc.text(`Date: ${sessionResult.rows[0].created_at}`);
        doc.moveDown();
        
        if (researchResult.rows.length > 0) {
            doc.fontSize(14).text('Research Findings:');
            doc.moveDown();
            doc.fontSize(10).text(researchResult.rows[0].content, { width: 500 });
        }
        
        doc.end();

    } catch (error) {
        console.error('PDF generation error:', error);
        res.status(500).json({ error: 'PDF generation failed' });
    }
});

// Start server
app.listen(port, () => {
    console.log(`Deep Market Research API running on port ${port}`);
});
