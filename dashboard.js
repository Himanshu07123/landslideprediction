/**
 * Dashboard JavaScript - Index page functionality
 * Handles sensor data loading, warning log, and real-time updates
 */

// Sensor data polling interval
let sensorInterval = null;
let warningInterval = null;
const REFRESH_INTERVAL = 60000; // 60 seconds

// Load sensor data
async function loadSensors() {
    try {
        const response = await fetch('/api/sensor-data');
        const data = await response.json();
        
        if (data.ok) {
            updateSensorGrid(data.sensors);
            updateStats(data.sensors);
            updateRiskIndicators(data.sensors);
        }
    } catch (error) {
        console.error('Error loading sensors:', error);
        showToast('Failed to load sensor data', 'error');
    }
}

// Update sensor grid
function updateSensorGrid(sensors) {
    const grid = document.getElementById('sensorGrid');
    if (!grid) return;
    
    if (!sensors || sensors.length === 0) {
        grid.innerHTML = '<div class="empty-state">No sensor data available</div>';
        return;
    }
    
    grid.innerHTML = sensors.map(sensor => {
        const riskClass = sensor.risk_level.toLowerCase();
        
        return `
            <div class="sensor-card ${riskClass === 'high' ? 'high-risk' : ''}">
                <div class="sensor-header">
                    <div class="sensor-name">
                        <span class="icon">📍</span>
                        ${sensor.name}
                    </div>
                    <span class="risk-badge ${riskClass}">${sensor.risk_level}</span>
                </div>
                <div class="sensor-data">
                    <div class="sensor-item">
                        <div class="sensor-item-label">Rainfall</div>
                        <div class="sensor-item-value">${sensor.rainfall} mm</div>
                    </div>
                    <div class="sensor-item">
                        <div class="sensor-item-label">Moisture</div>
                        <div class="sensor-item-value">${sensor.soil_moisture}%</div>
                    </div>
                    <div class="sensor-item">
                        <div class="sensor-item-label">Probability</div>
                        <div class="sensor-item-value ${riskClass}">${sensor.probability}%</div>
                    </div>
                </div>
                <div class="sensor-footer">
                    <span class="sensor-timestamp">
                        <i class="fas fa-clock"></i> ${sensor.timestamp}
                    </span>
                    <span class="sensor-status ${sensor.alert_sent ? 'alert-sent' : 'monitoring'}">
                        <i class="fas ${sensor.alert_sent ? 'fa-bell' : 'fa-eye'}"></i>
                        ${sensor.alert_sent ? 'Alert Sent' : 'Monitoring'}
                    </span>
                </div>
            </div>
        `;
    }).join('');
}

// Update statistics
function updateStats(sensors) {
    if (!sensors || sensors.length === 0) return;
    
    const total = sensors.length;
    const highRisk = sensors.filter(s => s.risk_level === 'High').length;
    const moderateRisk = sensors.filter(s => s.risk_level === 'Moderate').length;
    const safeRisk = sensors.filter(s => s.risk_level === 'Safe').length;
    
    // Update stat cards
    const totalEl = document.getElementById('totalSensors');
    const highEl = document.getElementById('highRisk');
    const moderateEl = document.getElementById('moderateRisk');
    const safeEl = document.getElementById('safeSensors');
    
    if (totalEl) totalEl.textContent = total;
    if (highEl) highEl.textContent = highRisk;
    if (moderateEl) moderateEl.textContent = moderateRisk;
    if (safeEl) safeEl.textContent = safeRisk;
}

// Update risk indicators
function updateRiskIndicators(sensors) {
    const indicator = document.getElementById('riskIndicator');
    const statusText = document.getElementById('riskStatus');
    
    if (!indicator || !statusText) return;
    
    const hasHighRisk = sensors.some(s => s.risk_level === 'High');
    const hasModerateRisk = sensors.some(s => s.risk_level === 'Moderate');
    
    if (hasHighRisk) {
        indicator.className = 'risk-indicator high';
        statusText.textContent = 'High Risk Alert';
        statusText.style.color = 'var(--high)';
    } else if (hasModerateRisk) {
        indicator.className = 'risk-indicator moderate';
        statusText.textContent = 'Moderate Risk';
        statusText.style.color = 'var(--moderate)';
    } else {
        indicator.className = 'risk-indicator safe';
        statusText.textContent = 'All Clear';
        statusText.style.color = 'var(--safe)';
    }
}

// Load warning log
async function loadWarningLog() {
    try {
        const response = await fetch('/api/warning-log');
        const data = await response.json();
        
        if (data.ok) {
            updateWarningLog(data.warnings);
        }
    } catch (error) {
        console.error('Error loading warning log:', error);
    }
}

// Update warning log
function updateWarningLog(warnings) {
    const list = document.getElementById('warningLog');
    if (!list) return;
    
    if (!warnings || warnings.length === 0) {
        list.innerHTML = '<div class="empty-log">No warnings recorded</div>';
        return;
    }
    
    list.innerHTML = warnings.slice(0, 10).map(w => `
        <div class="warning-item">
            <div class="warning-icon high">
                <i class="fas fa-exclamation-triangle"></i>
            </div>
            <div class="warning-content">
                <div class="warning-location">${w.location}</div>
                <div class="warning-details">
                    Risk: <strong>${w.probability}%</strong> • 
                    SMS: <strong>${w.sms_count}</strong> sent
                </div>
            </div>
            <div class="warning-time">${w.time}</div>
        </div>
    `).join('');
}

// Start auto-refresh
function startAutoRefresh() {
    // Initial load
    loadSensors();
    loadWarningLog();
    
    // Set up intervals
    sensorInterval = setInterval(loadSensors, REFRESH_INTERVAL);
    warningInterval = setInterval(loadWarningLog, REFRESH_INTERVAL);
}

// Stop auto-refresh
function stopAutoRefresh() {
    if (sensorInterval) clearInterval(sensorInterval);
    if (warningInterval) clearInterval(warningInterval);
}

// Enhanced Dashboard Interactive Features
class DashboardInteractive {
    constructor() {
        this.charts = {};
        this.notifications = [];
        this.init();
    }

    init() {
        this.addInteractiveCharts();
        this.addLiveAnimations();
        this.addFilteringAndSearch();
        this.addExportFeatures();
        this.addAdvancedTooltips();
        this.addKeyboardNavigation();
    }

    addInteractiveCharts() {
        this.createRiskDistributionChart();
        this.createTimelineChart();
        this.createRealtimeGauge();
    }

    createRiskDistributionChart() {
        const canvas = document.getElementById('riskChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const data = this.getRiskDistributionData();
        
        // Create animated pie chart
        this.animatePieChart(ctx, data, canvas);
    }

    animatePieChart(ctx, data, canvas) {
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = Math.min(centerX, centerY) - 20;
        
        let currentAngle = -Math.PI / 2;
        const total = data.reduce((sum, item) => sum + item.value, 0);
        
        data.forEach((segment, index) => {
            const sliceAngle = (segment.value / total) * 2 * Math.PI;
            
            // Animate each segment
            setTimeout(() => {
                this.drawPieSegment(ctx, centerX, centerY, radius, currentAngle, currentAngle + sliceAngle, segment.color);
                this.addChartLabel(ctx, centerX, centerY, radius, currentAngle + sliceAngle / 2, segment.label, segment.value);
                currentAngle += sliceAngle;
            }, index * 200);
        });
    }

    drawPieSegment(ctx, centerX, centerY, radius, startAngle, endAngle, color) {
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
        ctx.lineTo(centerX, centerY);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = '#1a1d23';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    addChartLabel(ctx, centerX, centerY, radius, angle, label, value) {
        const labelX = centerX + Math.cos(angle) * (radius * 0.7);
        const labelY = centerY + Math.sin(angle) * (radius * 0.7);
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${label}: ${value}`, labelX, labelY);
    }

    getRiskDistributionData() {
        const sensors = document.querySelectorAll('.sensor-card');
        const distribution = { safe: 0, moderate: 0, high: 0 };
        
        sensors.forEach(sensor => {
            const riskBadge = sensor.querySelector('.risk-badge');
            if (riskBadge) {
                const risk = riskBadge.textContent.toLowerCase();
                distribution[risk] = (distribution[risk] || 0) + 1;
            }
        });
        
        return [
            { label: 'Safe', value: distribution.safe || 0, color: '#34a853' },
            { label: 'Moderate', value: distribution.moderate || 0, color: '#fbbc04' },
            { label: 'High', value: distribution.high || 0, color: '#ea4335' }
        ];
    }

    createTimelineChart() {
        const canvas = document.getElementById('timelineChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        const data = this.getTimelineData();
        
        this.drawLineChart(ctx, data, canvas);
    }

    drawLineChart(ctx, data, canvas) {
        const padding = 40;
        const width = canvas.width - padding * 2;
        const height = canvas.height - padding * 2;
        
        // Draw axes
        ctx.strokeStyle = '#5f6368';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding, canvas.height - padding);
        ctx.lineTo(canvas.width - padding, canvas.height - padding);
        ctx.stroke();
        
        // Draw data line with animation
        const maxValue = Math.max(...data.map(d => d.value));
        const xStep = width / (data.length - 1);
        
        ctx.strokeStyle = '#1a73e8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        
        data.forEach((point, index) => {
            const x = padding + index * xStep;
            const y = canvas.height - padding - (point.value / maxValue) * height;
            
            if (index === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
            
            // Draw point
            ctx.fillStyle = '#1a73e8';
            ctx.beginPath();
            ctx.arc(x, y, 4, 0, Math.PI * 2);
            ctx.fill();
        });
        
        ctx.stroke();
    }

    getTimelineData() {
        // Generate sample timeline data (replace with real data)
        const hours = 24;
        const data = [];
        for (let i = 0; i < hours; i++) {
            data.push({
                time: `${i}:00`,
                value: Math.random() * 100
            });
        }
        return data;
    }

    createRealtimeGauge() {
        const gauge = document.getElementById('riskGauge');
        if (!gauge) return;

        this.animateGauge(gauge);
    }

    animateGauge(gauge) {
        const riskLevel = this.getCurrentRiskLevel();
        const percentage = this.getRiskPercentage(riskLevel);
        
        gauge.style.setProperty('--percentage', percentage);
        gauge.className = `risk-gauge ${riskLevel.toLowerCase()}`;
    }

    getCurrentRiskLevel() {
        const highRiskCount = document.querySelectorAll('.sensor-card.high-risk').length;
        if (highRiskCount > 0) return 'HIGH';
        const moderateRiskCount = document.querySelectorAll('.sensor-card .risk-badge.moderate').length;
        if (moderateRiskCount > 0) return 'MODERATE';
        return 'SAFE';
    }

    getRiskPercentage(riskLevel) {
        switch (riskLevel) {
            case 'HIGH': return 85;
            case 'MODERATE': return 50;
            default: return 15;
        }
    }

    addLiveAnimations() {
        this.animateSensorCards();
        this.animateStatistics();
        this.addPulseEffects();
    }

    animateSensorCards() {
        const cards = document.querySelectorAll('.sensor-card');
        cards.forEach((card, index) => {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            
            setTimeout(() => {
                card.style.transition = 'all 0.5s ease-out';
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, index * 100);
        });
    }

    animateStatistics() {
        const statValues = document.querySelectorAll('.stat-value');
        statValues.forEach(stat => {
            const finalValue = parseInt(stat.textContent);
            let currentValue = 0;
            const increment = finalValue / 30;
            
            const timer = setInterval(() => {
                currentValue += increment;
                if (currentValue >= finalValue) {
                    currentValue = finalValue;
                    clearInterval(timer);
                }
                stat.textContent = Math.floor(currentValue);
            }, 50);
        });
    }

    addPulseEffects() {
        const highRiskCards = document.querySelectorAll('.sensor-card.high-risk');
        highRiskCards.forEach(card => {
            card.classList.add('pulse');
        });
    }

    addFilteringAndSearch() {
        this.createFilterControls();
        this.addSearchFunctionality();
        this.addSortOptions();
    }

    createFilterControls() {
        const container = document.getElementById('sensorControls');
        if (!container) return;

        const filters = ['All', 'Safe', 'Moderate', 'High'];
        const filterHTML = filters.map(filter => `
            <button class="filter-btn ${filter === 'All' ? 'active' : ''}" data-filter="${filter}">
                ${filter}
            </button>
        `).join('');

        container.innerHTML += `
            <div class="filter-controls">
                ${filterHTML}
            </div>
        `;

        this.attachFilterListeners();
    }

    attachFilterListeners() {
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.filterSensors(e.target.dataset.filter);
            });
        });
    }

    filterSensors(filter) {
        const cards = document.querySelectorAll('.sensor-card');
        cards.forEach(card => {
            const riskBadge = card.querySelector('.risk-badge');
            const risk = riskBadge ? riskBadge.textContent.toLowerCase() : '';
            
            if (filter === 'All' || risk === filter.toLowerCase()) {
                card.style.display = 'block';
                card.classList.add('fade-in');
            } else {
                card.style.display = 'none';
            }
        });
    }

    addSearchFunctionality() {
        const searchInput = document.getElementById('sensorSearch');
        if (!searchInput) return;

        searchInput.addEventListener('input', debounce((e) => {
            this.searchSensors(e.target.value);
        }, 300));
    }

    searchSensors(query) {
        const cards = document.querySelectorAll('.sensor-card');
        const lowerQuery = query.toLowerCase();
        
        cards.forEach(card => {
            const name = card.querySelector('.sensor-name').textContent.toLowerCase();
            if (name.includes(lowerQuery)) {
                card.style.display = 'block';
                card.classList.add('highlight');
            } else {
                card.style.display = 'none';
            }
        });
    }

    addSortOptions() {
        const sortSelect = document.getElementById('sortSensors');
        if (!sortSelect) return;

        sortSelect.addEventListener('change', (e) => {
            this.sortSensors(e.target.value);
        });
    }

    sortSensors(criteria) {
        const grid = document.getElementById('sensorGrid');
        const cards = Array.from(grid.querySelectorAll('.sensor-card'));
        
        cards.sort((a, b) => {
            switch (criteria) {
                case 'risk':
                    return this.getRiskValue(b) - this.getRiskValue(a);
                case 'name':
                    return this.getSensorName(a).localeCompare(this.getSensorName(b));
                case 'rainfall':
                    return this.getRainfallValue(b) - this.getRainfallValue(a);
                default:
                    return 0;
            }
        });
        
        grid.innerHTML = '';
        cards.forEach(card => grid.appendChild(card));
    }

    getRiskValue(card) {
        const riskBadge = card.querySelector('.risk-badge');
        const risk = riskBadge ? riskBadge.textContent.toLowerCase() : '';
        switch (risk) {
            case 'high': return 3;
            case 'moderate': return 2;
            default: return 1;
        }
    }

    getSensorName(card) {
        return card.querySelector('.sensor-name').textContent;
    }

    getRainfallValue(card) {
        const rainfallEl = card.querySelector('.sensor-item-value');
        return parseFloat(rainfallEl.textContent) || 0;
    }

    addExportFeatures() {
        this.createExportButton();
        this.addPrintFunctionality();
    }

    createExportButton() {
        const header = document.querySelector('.page-header');
        if (!header) return;

        const exportBtn = document.createElement('button');
        exportBtn.className = 'btn btn-secondary';
        exportBtn.innerHTML = '<i class="fas fa-download"></i> Export Data';
        exportBtn.addEventListener('click', () => this.exportDashboardData());
        
        header.appendChild(exportBtn);
    }

    exportDashboardData() {
        const data = this.collectDashboardData();
        const csv = this.convertToCSV(data);
        this.downloadCSV(csv, 'landslide_dashboard_data.csv');
        showToast('Dashboard data exported successfully', 'success');
    }

    collectDashboardData() {
        const sensors = [];
        document.querySelectorAll('.sensor-card').forEach(card => {
            const name = this.getSensorName(card);
            const risk = card.querySelector('.risk-badge').textContent;
            const rainfall = card.querySelectorAll('.sensor-item-value')[0].textContent;
            const moisture = card.querySelectorAll('.sensor-item-value')[1].textContent;
            const probability = card.querySelectorAll('.sensor-item-value')[2].textContent;
            
            sensors.push({ name, risk, rainfall, moisture, probability });
        });
        
        return sensors;
    }

    convertToCSV(data) {
        if (data.length === 0) return '';
        
        const headers = Object.keys(data[0]);
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(header => row[header]).join(','))
        ].join('\n');
        
        return csvContent;
    }

    downloadCSV(csv, filename) {
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        window.URL.revokeObjectURL(url);
    }

    addPrintFunctionality() {
        const printBtn = document.createElement('button');
        printBtn.className = 'btn btn-primary';
        printBtn.innerHTML = '<i class="fas fa-print"></i> Print';
        printBtn.addEventListener('click', () => window.print());
        
        const header = document.querySelector('.page-header');
        if (header) header.appendChild(printBtn);
    }

    addAdvancedTooltips() {
        this.addSensorTooltips();
        this.addChartTooltips();
        this.addStatTooltips();
    }

    addSensorTooltips() {
        document.querySelectorAll('.sensor-card').forEach(card => {
            const name = this.getSensorName(card);
            const risk = card.querySelector('.risk-badge').textContent;
            
            card.setAttribute('data-tooltip', `Location: ${name}\nRisk Level: ${risk}\nClick for details`);
        });
    }

    addChartTooltips() {
        document.querySelectorAll('canvas').forEach(canvas => {
            canvas.setAttribute('data-tooltip', 'Interactive chart - Hover for details');
        });
    }

    addStatTooltips() {
        document.querySelectorAll('.stat-card').forEach(card => {
            const label = card.querySelector('.stat-label').textContent;
            const value = card.querySelector('.stat-value').textContent;
            
            card.setAttribute('data-tooltip', `${label}: ${value}\nClick to view details`);
        });
    }

    addKeyboardNavigation() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + R to refresh data
            if ((e.ctrlKey || e.metaKey) && e.key === 'r') {
                e.preventDefault();
                this.refreshData();
            }
            
            // Ctrl/Cmd + E to export
            if ((e.ctrlKey || e.metaKey) && e.key === 'e') {
                e.preventDefault();
                this.exportDashboardData();
            }
            
            // Number keys for quick filtering
            if (e.key >= '1' && e.key <= '4') {
                const filters = ['All', 'Safe', 'Moderate', 'High'];
                const filterIndex = parseInt(e.key) - 1;
                this.filterSensors(filters[filterIndex]);
                
                // Update active button
                document.querySelectorAll('.filter-btn').forEach((btn, index) => {
                    btn.classList.toggle('active', index === filterIndex);
                });
            }
        });
    }

    refreshData() {
        showToast('Refreshing dashboard data...', 'info');
        loadSensors();
        loadWarningLog();
        
        // Reinitialize charts
        setTimeout(() => {
            this.createRiskDistributionChart();
            this.createTimelineChart();
            this.createRealtimeGauge();
        }, 1000);
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', function() {
    startAutoRefresh();
    
    // Initialize interactive dashboard features
    window.dashboardInteractive = new DashboardInteractive();
    
    // Add toast container if it doesn't exist
    if (!document.getElementById('toastContainer')) {
        const toastContainer = document.createElement('div');
        toastContainer.id = 'toastContainer';
        toastContainer.className = 'toast-container';
        document.body.appendChild(toastContainer);
    }
});

// Cleanup on page unload
window.addEventListener('beforeunload', function() {
    stopAutoRefresh();
});