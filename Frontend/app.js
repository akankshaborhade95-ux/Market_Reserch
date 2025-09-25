class MarketResearchApp {
    constructor() {
        this.apiBaseUrl = window.location.origin.includes('localhost') 
            ? 'http://localhost:3000' 
            : window.location.origin;
        
        this.init();
    }

    init() {
        this.bindEvents();
        this.loadResearchHistory();
    }

    bindEvents() {
        document.getElementById('researchForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.startResearch();
        });

        document.getElementById('downloadPdf').addEventListener('click', () => {
            this.downloadPdf();
        });
    }

    async startResearch() {
        const query = document.getElementById('query').value;
        const researchType = document.getElementById('researchType').value;

        if (!query.trim()) {
            alert('Please enter a research query');
            return;
        }

        this.showLoading(true);
        this.showResults(false);

        try {
            const response = await fetch(`${this.apiBaseUrl}/api/research`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    query: query.trim(),
                    researchType: researchType
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Research failed');
            }

            this.displayResults(data);
            this.loadResearchHistory(); // Refresh history

        } catch (error) {
            console.error('Research error:', error);
            alert('Research failed: ' + error.message);
        } finally {
            this.showLoading(false);
        }
    }

    displayResults(data) {
        document.getElementById('resultType').textContent = 
            `Research Type: ${this.formatResearchType(data.researchType)}`;
        document.getElementById('resultContent').textContent = data.content;
        
        // Store current session ID for PDF download
        this.currentSessionId = data.sessionId;
        
        this.showResults(true);
    }

    showLoading(show) {
        document.getElementById('loading').classList.toggle('hidden', !show);
        document.getElementById('researchBtn').disabled = show;
    }

    showResults(show) {
        document.getElementById('results').classList.toggle('hidden', !show);
    }

    async downloadPdf() {
        if (!this.currentSessionId) {
            alert('No research session available for download');
            return;
        }

        try {
            const response = await fetch(`${this.apiBaseUrl}/api/report/${this.currentSessionId}`);
            if (!response.ok) {
                throw new Error('Failed to generate PDF');
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `research-report-${this.currentSessionId}.pdf`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);

        } catch (error) {
            console.error('PDF download error:', error);
            alert('Failed to download PDF: ' + error.message);
        }
    }

    async loadResearchHistory() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/api/research/history`);
            const history = await response.json();

            const historyList = document.getElementById('historyList');
            historyList.innerHTML = '';

            if (history.length === 0) {
                historyList.innerHTML = '<p>No research history yet.</p>';
                return;
            }

            history.forEach(item => {
                const historyItem = document.createElement('div');
                historyItem.className = 'history-item';
                historyItem.innerHTML = `
                    <strong>${item.query_text}</strong>
                    <br>
                    <small>Type: ${this.formatResearchType(item.research_type)}</small>
                    <br>
                    <small>Date: ${new Date(item.created_at).toLocaleString()}</small>
                `;
                historyItem.addEventListener('click', () => {
                    this.loadResearchItem(item.session_id);
                });
                historyList.appendChild(historyItem);
            });

        } catch (error) {
            console.error('Failed to load history:', error);
        }
    }

    async loadResearchItem(sessionId) {
        this.showLoading(true);

        try {
            // In a real implementation, you'd have an endpoint to get specific research results
            // For now, we'll just show a message and set the current session
            this.currentSessionId = sessionId;
            alert('Research session loaded. You can now download the PDF report.');
        } catch (error) {
            console.error('Failed to load research item:', error);
            alert('Failed to load research session');
        } finally {
            this.showLoading(false);
        }
    }

    formatResearchType(type) {
        const types = {
            'competitive_analysis': 'Competitive Analysis',
            'market_gaps': 'Market Gap Identification',
            'industry_trends': 'Industry Trends'
        };
        return types[type] || type;
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new MarketResearchApp();
});
