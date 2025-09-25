-- Market Research Database Schema

CREATE TABLE research_sessions (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) UNIQUE NOT NULL,
    query_text TEXT NOT NULL,
    research_type VARCHAR(50) CHECK (research_type IN ('competitive_analysis', 'market_gaps', 'industry_trends')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE research_results (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) REFERENCES research_sessions(session_id),
    content TEXT NOT NULL,
    citations JSONB,
    insights TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE competitors (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) REFERENCES research_sessions(session_id),
    company_name VARCHAR(255) NOT NULL,
    strengths TEXT,
    weaknesses TEXT,
    market_share VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE market_gaps (
    id SERIAL PRIMARY KEY,
    session_id VARCHAR(100) REFERENCES research_sessions(session_id),
    gap_description TEXT NOT NULL,
    opportunity_size VARCHAR(100),
    target_audience TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for better performance
CREATE INDEX idx_research_sessions_created ON research_sessions(created_at);
CREATE INDEX idx_research_results_session ON research_results(session_id);
CREATE INDEX idx_competitors_session ON competitors(session_id);
CREATE INDEX idx_market_gaps_session ON market_gaps(session_id);
