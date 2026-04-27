/**
 * eBird功能函数扩展
 */

// 继续扩展eBirdIntegration类的方法
Object.assign(eBirdIntegration.prototype, {
    /**
     * 获取eBird数据
     */
    async fetchEBirdData() {
        const locationInput = document.getElementById('location-input');
        const dataRange = document.getElementById('data-range');
        const yearComparison = document.getElementById('year-comparison');

        const locationName = locationInput.value.trim();
        const days = parseInt(dataRange.value);
        const years = yearComparison.value ? yearComparison.value.split(',').map(y => parseInt(y)) : null;

        if (!locationName) {
            alert('请输入或选择绿地');
            return;
        }

        // 检查绿地是否存在且有坐标（原类功能）
        if (!this.greenSpaces[locationName] || !this.greenSpaces[locationName].lat) {
            alert('请先在地图上为该绿地选择位置');
            return;
        }

        this.showLoading(true);

        try {
            const location = this.greenSpaces[locationName];

            // 获取附近的热点
            console.log('获取附近热点...');
            const hotspots = await this.ebirdAPI.getNearbyHotspots(location.lat, location.lng, 5);

            // 获取近期观察数据
            console.log('获取近期观察数据...');
            const recentObs = await this.ebirdAPI.getRecentObservations(location.regionCode, days);

            // 分析数据
            const analysis = this.ebirdAPI.analyzeSpeciesData(recentObs);

            // 如果选择了年度对比，获取历史数据
            let yearlyData = null;
            if (years && years.length > 0) {
                console.log('获取年度对比数据...');
                yearlyData = await this.ebirdAPI.getYearlyComparison(location.regionCode, years);
            }

            // 存储当前数据
            this.currentData = {
                location: locationName,
                hotspots: hotspots,
                analysis: analysis,
                yearlyData: yearlyData,
                lastUpdate: new Date().toLocaleString('zh-CN')
            };

            // 显示结果
            this.displayResults();

        } catch (error) {
            console.error('获取eBird数据失败:', error);
            alert(`获取数据失败: ${error.message}`);
        } finally {
            this.showLoading(false);
        }
    },

    /**
     * 显示/隐藏加载指示器
     * @param {boolean} show - 是否显示
     */
    showLoading(show) {
        const loading = document.getElementById('ebird-loading');
        const results = document.getElementById('ebird-results');
        
        if (show) {
            loading.style.display = 'block';
            results.style.display = 'none';
            this.isLoading = true;
        } else {
            loading.style.display = 'none';
            if (this.currentData) {
                results.style.display = 'block';
            }
            this.isLoading = false;
        }
    },

    /**
     * 显示结果数据
     */
    displayResults() {
        if (!this.currentData) return;
        
        const { analysis, hotspots, yearlyData, lastUpdate } = this.currentData;
        
        // 更新摘要数据
        document.getElementById('total-species').textContent = analysis.totalSpecies;
        document.getElementById('total-observations').textContent = analysis.rawObservations;
        document.getElementById('total-hotspots').textContent = hotspots.length;
        document.getElementById('last-update').textContent = lastUpdate;
        
        // 更新物种清单表格
        this.updateSpeciesTable(analysis.speciesList);
        
        // 更新地点统计表格
        this.updateLocationTable(analysis.locationStats);
        
        // 更新年度趋势
        if (yearlyData) {
            this.updateYearlyTrend(yearlyData);
        }
        
        // 显示结果区域
        document.getElementById('ebird-results').style.display = 'block';
    },

    /**
     * 更新物种清单表格
     * @param {Array} speciesList - 物种列表
     */
    updateSpeciesTable(speciesList) {
        const tbody = document.querySelector('#species-table tbody');
        tbody.innerHTML = speciesList.slice(0, 50).map(species => `
            <tr>
                <td>${species.comName || '未知'}</td>
                <td><em>${species.sciName}</em></td>
                <td>${species.count}</td>
                <td>${species.locations.length}</td>
                <td>${species.firstSeen}</td>
                <td>${species.lastSeen}</td>
            </tr>
        `).join('');
    },

    /**
     * 更新地点统计表格
     * @param {Array} locationStats - 地点统计
     */
    updateLocationTable(locationStats) {
        const tbody = document.querySelector('#location-table tbody');
        tbody.innerHTML = locationStats.slice(0, 20).map(location => `
            <tr>
                <td>${location.name}</td>
                <td>${location.speciesCount}</td>
                <td>${location.observations}</td>
            </tr>
        `).join('');
    },

    /**
     * 更新年度趋势图
     * @param {Object} yearlyData - 年度数据
     */
    updateYearlyTrend(yearlyData) {
        const trendChart = document.getElementById('trend-chart');
        
        const years = Object.keys(yearlyData).sort();
        const chartData = years.map(year => ({
            year: year,
            species: yearlyData[year].totalSpecies,
            observations: yearlyData[year].totalObservations
        }));
        
        // 简单的文本图表显示
        trendChart.innerHTML = `
            <div class="trend-table">
                <h4>年度物种数量趋势</h4>
                <table class="ebird-table">
                    <thead>
                        <tr>
                            <th>年份</th>
                            <th>物种总数</th>
                            <th>观察记录数</th>
                            <th>较上年变化</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${chartData.map((data, index) => {
                            const prevData = index > 0 ? chartData[index - 1] : null;
                            const change = prevData ? 
                                ((data.species - prevData.species) / prevData.species * 100).toFixed(1) : 
                                'N/A';
                            const changeClass = change !== 'N/A' ? 
                                (parseFloat(change) > 0 ? 'positive' : 'negative') : '';
                            
                            return `
                                <tr>
                                    <td>${data.year}</td>
                                    <td>${data.species}</td>
                                    <td>${data.observations}</td>
                                    <td class="${changeClass}">
                                        ${change !== 'N/A' ? `${change > 0 ? '+' : ''}${change}%` : 'N/A'}
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }
});

// 全局初始化函数
window.initeBirdIntegration = function() {
    const ebirdIntegration = new eBirdIntegration();
    ebirdIntegration.init();
    return ebirdIntegration;
};